import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import type { Types } from "mongoose";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
import { notify } from "../notifications/notifications.js";
import { sendAlert } from "../inquiries/notifications.js";
import { dayKey, dayStart } from "./dates.js";
import { classifySource, describeClient, describePlace, hostOf } from "./classify.js";
import { AnalyticsEvent, DailySalt, VisitSession, Visitor, type SettingsAttrs } from "./analytics.model.js";
import { getSettings, leadRecipients } from "./settings.service.js";

export const VISITOR_COOKIE = "qm_vid";
export const SESSION_IDLE_MS = 30 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: env.COOKIE_SECURE, path: "/" };

export const setVisitorCookie = (res: Response, id: string, days: number) => res.cookie(VISITOR_COOKIE, id, { ...cookieOptions, maxAge: days * 86_400_000 });
export const clearVisitorCookie = (res: Response) => res.clearCookie(VISITOR_COOKIE, cookieOptions);

export function consentCookie(req: Request): string {
  const value = req.cookies?.[VISITOR_COOKIE] as string | undefined;
  return value && UUID.test(value) ? value : "";
}

export const newVisitorId = () => randomUUID();

/** Cookieless id: same browser and address give the same id until the day's salt is thrown away. */
export async function anonymousId(req: Request, now = new Date()): Promise<string> {
  const day = dayKey(now);
  const salt = await DailySalt.findOneAndUpdate(
    { day },
    { $setOnInsert: { salt: randomBytes(32).toString("hex") } },
    { upsert: true, returnDocument: "after" },
  ).lean();
  return `a-${createHash("sha256").update(`${salt!.salt}|${req.ip ?? ""}|${req.get("user-agent") ?? ""}`).digest("hex").slice(0, 32)}`;
}

// One request at a time per visitor, so two quick requests cannot both open a new session.
const queues = new Map<string, Promise<unknown>>();
export function serialized<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(task);
  queues.set(key, run);
  void run.catch(() => undefined).finally(() => {
    if (queues.get(key) === run) queues.delete(key);
  });
  return run;
}

export interface Landing {
  path: string;
  referrer: string;
  utm: Partial<Record<"source" | "medium" | "campaign" | "term" | "content", string>>;
}

const ownHosts = () => [env.FRONTEND_URL, ...env.CORS_ALLOWED_ORIGINS].map(hostOf).filter(Boolean);

export const findActiveSession = (visitor: Types.ObjectId, now = new Date()) =>
  VisitSession.findOne({ visitor, last_at: { $gte: new Date(now.getTime() - SESSION_IDLE_MS) } }).sort({ last_at: -1 });

/** Finds or creates the visitor and their current session. */
export async function openSession(req: Request, vid: string, consented: boolean, landing: Landing, now = new Date()) {
  const client = describeClient(req.get("user-agent") ?? "");
  const place = describePlace(req);
  const { source, referrer_host } = classifySource(landing.utm.source ?? "", landing.referrer, ownHosts());

  const visitor = await Visitor.findOneAndUpdate(
    { vid },
    {
      $setOnInsert: { consented, first_seen: now, first_source: source, first_referrer: referrer_host },
      $set: { last_seen: now, ...client, ...(place.country ? place : {}) },
    },
    { upsert: true, returnDocument: "after" },
  );
  let session = await findActiveSession(visitor!._id, now);
  if (session) return { visitor: visitor!, session, isNew: false };

  session = await VisitSession.create({
    visitor: visitor!._id,
    started_at: now,
    last_at: now,
    consented,
    is_returning: visitor!.sessions > 0,
    entry_path: landing.path,
    exit_path: landing.path,
    source,
    referrer_host,
    utm_source: landing.utm.source ?? "",
    utm_medium: landing.utm.medium ?? "",
    utm_campaign: landing.utm.campaign ?? "",
    utm_term: landing.utm.term ?? "",
    utm_content: landing.utm.content ?? "",
    ...client,
    ...place,
  });
  await Visitor.updateOne({ _id: visitor!._id }, { $inc: { sessions: 1 } });
  return { visitor: visitor!, session, isNew: true };
}

/**
 * When a visitor accepts, their current cookieless visit moves to the new id, so the landing page and traffic source
 * are kept and nothing is counted twice.
 */
export async function adoptAnonymousVisit(req: Request, vid: string) {
  const anonymous = await Visitor.findOne({ vid: await anonymousId(req) });
  if (!anonymous || !(await findActiveSession(anonymous._id))) return;
  await Visitor.updateOne({ _id: anonymous._id }, { $set: { vid, consented: true } });
  await VisitSession.updateMany({ visitor: anonymous._id }, { $set: { consented: true } });
}

/** Raises the daily-visitors alert once per day when the configured number is reached. */
export async function checkTrafficAlert(settings: SettingsAttrs, now = new Date()) {
  if (!settings.alert_daily_visitors) return;
  const today = dayKey(now);
  const visits = await VisitSession.countDocuments({ started_at: { $gte: dayStart(today) } });
  if (visits < settings.alert_daily_visitors) return;
  const title = `Traffic alert: ${settings.alert_daily_visitors} visits reached today`;
  if (!(await notify({ type: "traffic_alert", title, link: "/", key: `traffic-${today}` }))) return;
  if (settings.alert_by_email) await sendAlert(leadRecipients(settings), title, `${title} (${today}).`);
}

/**
 * Called after a contact form is saved: links the lead to the visitor's current session and records the submission.
 * Never fails the submission.
 */
export async function linkSubmission(req: Request, inquiryId: unknown, optedOut: boolean) {
  try {
    if (optedOut || !(await getSettings()).tracking_enabled) return null;
    const vid = consentCookie(req) || (await anonymousId(req));
    const visitor = await Visitor.findOne({ vid });
    if (!visitor) return null;
    const session = await findActiveSession(visitor._id);
    if (!session) return null;
    await AnalyticsEvent.create({
      eid: `submit-${String(inquiryId)}`,
      visitor: visitor._id,
      session: session._id,
      type: "form_submit",
      path: session.exit_path,
      page_type: "contact",
      country: session.country,
      source: session.source,
      at: new Date(),
    });
    await VisitSession.updateOne({ _id: session._id }, { $set: { converted: true }, $inc: { interactions: 1 } });
    return { visitor_id: visitor.vid, session_id: session._id, landing_page: session.entry_path, referrer_source: session.source };
  } catch (err) {
    logger.warn("lead linking failed", { message: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
