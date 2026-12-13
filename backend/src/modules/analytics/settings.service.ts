import { env } from "../../config/env.js";
import { AnalyticsSettings, type SettingsAttrs } from "./analytics.model.js";

export async function getSettings(): Promise<SettingsAttrs> {
  const found = await AnalyticsSettings.findOne({ key: "main" }).lean();
  return (found ?? new AnalyticsSettings().toObject()) as SettingsAttrs;
}

export async function saveSettings(changes: Partial<SettingsAttrs>): Promise<SettingsAttrs> {
  const doc = (await AnalyticsSettings.findOne({ key: "main" })) ?? new AnalyticsSettings();
  doc.set(changes);
  await doc.save();
  return doc.toObject() as SettingsAttrs;
}

/** Addresses set in the admin take priority over the server's env list. */
export const leadRecipients = (s: SettingsAttrs): string[] => (s.notification_emails.length ? s.notification_emails : env.INQUIRY_NOTIFICATION_EMAILS);
