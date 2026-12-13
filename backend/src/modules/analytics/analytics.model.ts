import { Schema, model, type Types } from "mongoose";

export const EVENT_TYPES = [
  "pageview", "contact_click", "email_click", "whatsapp_click", "phone_click", "cta_click", "form_start", "form_submit",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const PAGE_TYPES = ["home", "projects", "project", "services", "service", "about", "contact", "blog", "post", "legal", "other"] as const;
export type PageType = (typeof PAGE_TYPES)[number];

export const SOURCES = ["Direct", "Google", "Facebook", "LinkedIn", "Instagram", "Referral", "Campaign"] as const;

interface Place {
  country: string;
  region: string;
  city: string;
}
interface Client {
  device: string;
  browser: string;
  os: string;
}

export interface VisitorAttrs extends Place, Client {
  vid: string;
  consented: boolean;
  first_seen: Date;
  last_seen: Date;
  sessions: number;
  pageviews: number;
  engaged_ms: number;
  first_source: string;
  first_referrer: string;
}

export interface SessionAttrs extends Place, Client {
  visitor: Types.ObjectId;
  started_at: Date;
  last_at: Date;
  engaged_ms: number;
  pageviews: number;
  interactions: number;
  is_returning: boolean;
  consented: boolean;
  converted: boolean;
  entry_path: string;
  exit_path: string;
  source: string;
  referrer_host: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
}

export interface EventAttrs {
  eid: string;
  visitor: Types.ObjectId;
  session: Types.ObjectId;
  type: EventType;
  path: string;
  page_type: PageType;
  slug: string;
  engaged_ms: number;
  target: string;
  country: string;
  source: string;
  at: Date;
}

const text = { type: String, default: "" };
const count = { type: Number, default: 0 };
const place = { country: text, region: text, city: text };
const client = { device: text, browser: text, os: text };

const visitorSchema = new Schema<VisitorAttrs>(
  {
    vid: { type: String, required: true, unique: true },
    consented: { type: Boolean, default: false },
    first_seen: { type: Date, required: true },
    last_seen: { type: Date, required: true, index: true },
    sessions: count,
    pageviews: count,
    engaged_ms: count,
    first_source: text,
    first_referrer: text,
    ...place,
    ...client,
  },
  { collection: "analytics_visitors" },
);

const sessionSchema = new Schema<SessionAttrs>(
  {
    visitor: { type: Schema.Types.ObjectId, ref: "AnalyticsVisitor", required: true },
    started_at: { type: Date, required: true, index: true },
    last_at: { type: Date, required: true },
    engaged_ms: count,
    pageviews: count,
    interactions: count,
    is_returning: { type: Boolean, default: false },
    consented: { type: Boolean, default: false },
    converted: { type: Boolean, default: false },
    entry_path: text,
    exit_path: text,
    source: { type: String, default: "Direct" },
    referrer_host: text,
    utm_source: text,
    utm_medium: text,
    utm_campaign: text,
    utm_term: text,
    utm_content: text,
    ...place,
    ...client,
  },
  { collection: "analytics_sessions" },
);
sessionSchema.index({ visitor: 1, last_at: -1 });

const eventSchema = new Schema<EventAttrs>(
  {
    eid: { type: String, required: true, unique: true },
    visitor: { type: Schema.Types.ObjectId, ref: "AnalyticsVisitor", required: true },
    session: { type: Schema.Types.ObjectId, ref: "AnalyticsSession", required: true, index: true },
    type: { type: String, enum: EVENT_TYPES, required: true },
    path: text,
    page_type: { type: String, enum: PAGE_TYPES, default: "other" },
    slug: text,
    engaged_ms: count,
    target: text,
    country: text,
    source: text,
    at: { type: Date, required: true, index: true },
  },
  { collection: "analytics_events" },
);
eventSchema.index({ visitor: 1, at: -1 });
eventSchema.index({ type: 1, page_type: 1, at: -1 });
eventSchema.index({ page_type: 1, slug: 1, at: -1 });

/** One random salt per day for cookieless visitor ids; MongoDB deletes it after two days. */
const saltSchema = new Schema<{ day: string; salt: string; created_at: Date }>(
  {
    day: { type: String, required: true, unique: true },
    salt: { type: String, required: true },
    created_at: { type: Date, default: Date.now, expires: 172_800 },
  },
  { collection: "analytics_salts" },
);

export interface SettingsAttrs {
  key: "main";
  tracking_enabled: boolean;
  consent_banner: boolean;
  cookie_days: number;
  retention_months: number;
  excluded_ips: string[];
  email_new_lead: boolean;
  notification_emails: string[];
  alert_daily_visitors: number;
  alert_by_email: boolean;
}

const settingsSchema = new Schema<SettingsAttrs>(
  {
    key: { type: String, default: "main", unique: true },
    tracking_enabled: { type: Boolean, default: true },
    consent_banner: { type: Boolean, default: true },
    cookie_days: { type: Number, default: 395, min: 1, max: 395 },
    retention_months: { type: Number, default: 14, min: 1, max: 60 },
    excluded_ips: { type: [String], default: [] },
    email_new_lead: { type: Boolean, default: true },
    notification_emails: { type: [String], default: [] },
    alert_daily_visitors: { type: Number, default: 0, min: 0 },
    alert_by_email: { type: Boolean, default: false },
  },
  { collection: "analytics_settings" },
);

export const Visitor = model<VisitorAttrs>("AnalyticsVisitor", visitorSchema);
export const VisitSession = model<SessionAttrs>("AnalyticsSession", sessionSchema);
export const AnalyticsEvent = model<EventAttrs>("AnalyticsEvent", eventSchema);
export const DailySalt = model("AnalyticsSalt", saltSchema);
export const AnalyticsSettings = model<SettingsAttrs>("AnalyticsSettings", settingsSchema);
