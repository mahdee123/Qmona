import express, { Router, type Request } from "express";
import { isbot } from "isbot";
import { z } from "zod";
import { env } from "../../config/env.js";
import { loadSession } from "../../middleware/session.js";
import { AnalyticsEvent, EVENT_TYPES, PAGE_TYPES, VisitSession, Visitor } from "./analytics.model.js";
import { getSettings } from "./settings.service.js";
import { adoptAnonymousVisit, anonymousId, checkTrafficAlert, clearVisitorCookie, consentCookie, newVisitorId, openSession, serialized, setVisitorCookie } from "./track.service.js";

const short = (max: number) => z.string().max(max).optional();
const path = z.string().max(200).regex(/^\/(?!\/)/);
const MAX_ENGAGED_MS = 4 * 3_600_000;

const event = z.object({
  id: z.uuid(),
  // form_submit is recorded by the server when the inquiry is saved, never accepted from the browser.
  type: z.enum(["engagement", ...EVENT_TYPES.filter((t) => t !== "form_submit")]),
  path,
  page_type: z.enum(PAGE_TYPES),
  slug: z.string().max(200).regex(/^[-a-zA-Z0-9_]*$/).optional(),
  target: short(100),
  engaged_ms: z.number().int().min(0).max(MAX_ENGAGED_MS).optional(),
});

const payload = z.object({
  consent: z.enum(["granted", "denied", "unset"]),
  webdriver: z.boolean().optional(),
  referrer: short(500),
  utm: z.object({ source: short(100), medium: short(100), campaign: short(150), term: short(150), content: short(150) }).optional(),
  events: z.array(event).max(10),
});

/** The browser must be on one of our own pages. */
function sameSite(req: Request) {
  const origin = req.get("origin");
  return origin ? env.CORS_ALLOWED_ORIGINS.includes(origin) : req.get("sec-fetch-site") === "same-origin";
}

export function collectRouter(): Router {
  const router = Router();

  /** Tells the website whether to track and whether to ask for consent. */
  router.get("/config", async (req, res) => {
    const s = await getSettings();
    res.setHeader("Cache-Control", "no-store");
    res.json({ enabled: s.tracking_enabled, banner: s.consent_banner });
  });

  router.post("/", express.json({ limit: "8kb", type: ["application/json", "text/plain"] }), loadSession, async (req, res) => {
    const done = () => void res.status(204).end();
    if (!sameSite(req)) return void res.status(403).end();
    const input = payload.parse(req.body ?? {});
    const settings = await getSettings();
    const ua = req.get("user-agent") ?? "";
    // Not counted: tracking off, bots, automated browsers, signed-in staff and excluded addresses.
    if (!settings.tracking_enabled || input.webdriver || !ua || isbot(ua) || req.user || settings.excluded_ips.includes(req.ip ?? "")) return done();

    const consented = input.consent === "granted" && settings.consent_banner;
    let vid = consented ? consentCookie(req) : "";
    if (consented) {
      if (!vid) {
        vid = newVisitorId();
        await adoptAnonymousVisit(req, vid);
      }
      setVisitorCookie(res, vid, settings.cookie_days);
    } else {
      if (req.cookies?.qm_vid) clearVisitorCookie(res);
      vid = await anonymousId(req);
    }
    if (!input.events.length) return done();

    let opened = false;
    await serialized(vid, async () => {
      for (const e of input.events) {
        const now = new Date();
        if (e.type === "engagement") {
          await recordEngagement(vid, e.id, e.engaged_ms ?? 0, now);
          continue;
        }
        if (await AnalyticsEvent.exists({ eid: e.id })) continue;
        const { visitor, session, isNew } = await openSession(req, vid, consented, { path: e.path, referrer: input.referrer ?? "", utm: input.utm ?? {} }, now);
        opened ||= isNew;
        await AnalyticsEvent.create({
          eid: e.id,
          visitor: visitor._id,
          session: session._id,
          type: e.type,
          path: e.path,
          page_type: e.page_type,
          slug: e.slug ?? "",
          target: e.target ?? "",
          country: session.country,
          source: session.source,
          at: now,
        });
        const isView = e.type === "pageview";
        await VisitSession.updateOne(
          { _id: session._id },
          { $set: { last_at: now, ...(isView ? { exit_path: e.path } : {}) }, $inc: isView ? { pageviews: 1 } : { interactions: 1 } },
        );
        if (isView) await Visitor.updateOne({ _id: visitor._id }, { $inc: { pageviews: 1 } });
      }
    });
    done();
    if (opened) await checkTrafficAlert(settings).catch(() => undefined);
  });

  return router;
}

/** The browser reports the page's total visible time so far; only the increase is added, so repeats are harmless. */
async function recordEngagement(vid: string, eid: string, total: number, now: Date) {
  const visitor = await Visitor.findOne({ vid }, "_id").lean();
  if (!visitor) return;
  const before = await AnalyticsEvent.findOneAndUpdate(
    { eid, visitor: visitor._id, type: "pageview", engaged_ms: { $lt: total } },
    { $set: { engaged_ms: total } },
    { returnDocument: "before" },
  ).lean();
  if (!before) return;
  // Reported time cannot exceed the time since the page was opened.
  const delta = Math.min(total, now.getTime() - before.at.getTime() + 5_000) - before.engaged_ms;
  if (delta <= 0) return;
  await Promise.all([
    VisitSession.updateOne({ _id: before.session }, { $set: { last_at: now }, $inc: { engaged_ms: delta } }),
    Visitor.updateOne({ _id: visitor._id }, { $set: { last_seen: now }, $inc: { engaged_ms: delta } }),
  ]);
}
