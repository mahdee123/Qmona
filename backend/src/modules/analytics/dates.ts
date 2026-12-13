import type { Request } from "express";
import { qs } from "../../lib/query.js";

/** Reports use the agency's local days (Dhaka, UTC+6, no daylight saving), like the inquiry date filters. */
export const TZ = "+06:00";
const OFFSET_MS = 6 * 3_600_000;
const DAY_MS = 86_400_000;

export const dayKey = (date: Date) => new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
export const dayStart = (day: string) => new Date(`${day}T00:00:00${TZ}`);

const valid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(dayStart(v).getTime());

/** ?from=&to= (both inclusive). Defaults to the last 30 days; at most two years. */
export function dateRange(req: Request, now = new Date()) {
  const to = valid(qs(req, "to")) ? qs(req, "to") : dayKey(now);
  const fallback = dayKey(new Date(dayStart(to).getTime() - 29 * DAY_MS));
  let from = valid(qs(req, "from")) ? qs(req, "from") : fallback;
  if (from > to) from = to;
  const end = new Date(dayStart(to).getTime() + DAY_MS);
  const start = new Date(Math.max(dayStart(from).getTime(), end.getTime() - 731 * DAY_MS));
  return { from: dayKey(start), to, start, end };
}
export type Range = ReturnType<typeof dateRange>;

/** Every day in the range, so charts show zero days instead of skipping them. */
export function daysIn(range: Range): string[] {
  const days: string[] = [];
  for (let t = range.start.getTime(); t < range.end.getTime(); t += DAY_MS) days.push(dayKey(new Date(t)));
  return days;
}
