import { logger } from "../../lib/logger.js";
import { Inquiry } from "../inquiries/inquiries.model.js";
import { AnalyticsEvent, VisitSession, Visitor } from "./analytics.model.js";
import { getSettings } from "./settings.service.js";

/** Deletes analytics older than the configured period and strips the address details from old enquiries. */
export async function applyRetention(now = new Date()) {
  const { retention_months } = await getSettings();
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - retention_months);
  const [events, sessions, visitors] = await Promise.all([
    AnalyticsEvent.deleteMany({ at: { $lt: cutoff } }),
    VisitSession.deleteMany({ last_at: { $lt: cutoff } }),
    Visitor.deleteMany({ last_seen: { $lt: cutoff } }),
    Inquiry.updateMany({ created_at: { $lt: cutoff }, ip_address: { $ne: "" } }, { $set: { ip_address: "", user_agent: "" } }, { timestamps: false }),
  ]);
  return { events: events.deletedCount, sessions: sessions.deletedCount, visitors: visitors.deletedCount };
}

export function scheduleRetention() {
  const run = () => void applyRetention().catch((err: unknown) => logger.warn("retention failed", { message: err instanceof Error ? err.message : String(err) }));
  run();
  setInterval(run, 86_400_000).unref();
}
