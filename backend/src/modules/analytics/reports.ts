import { Inquiry } from "../inquiries/inquiries.model.js";
import type { Range } from "./dates.js";
import { locations, projects, sources, timeseries, type Interval } from "./stats.service.js";

export interface Report {
  columns: string[];
  rows: (string | number)[][];
}

export const REPORT_TYPES = ["daily", "weekly", "monthly", "countries", "projects", "contacts", "leads", "sources"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

const INTERVALS: Partial<Record<ReportType, Interval>> = { daily: "day", weekly: "week", monthly: "month" };
const when = (d: Date | null) => (d ? new Date(d).toISOString().replace("T", " ").slice(0, 16) : "");

export async function buildReport(type: ReportType, r: Range): Promise<Report> {
  const interval = INTERVALS[type];
  if (interval) {
    const rows = await timeseries(r, interval);
    return {
      columns: [interval === "day" ? "Date" : interval === "week" ? "Week starting" : "Month", "Visits", "Unique visitors", "Page views", "Project views", "Submissions"],
      rows: rows.map((x) => [x.date, x.visitors, x.unique_visitors, x.page_views, x.project_views, x.submissions]),
    };
  }
  if (type === "countries") {
    const data = await locations(r);
    return { columns: ["Country", "Visitors", "Visits", "Share %"], rows: data.countries.map((c) => [c.country || "Unknown", c.visitors, c.visits, c.percentage]) };
  }
  if (type === "projects") {
    const data = await projects(r);
    return {
      columns: ["Project", "Slug", "Views", "Unique visitors", "Returning", "Avg seconds", "Top source", "Last viewed (UTC)", "Visits that enquired", "Conversion %"],
      rows: data.map((p) => [p.name, p.slug, p.views, p.unique_visitors, p.returning_visitors, p.avg_seconds, p.top_source, when(p.last_viewed), p.conversions, p.conversion_rate]),
    };
  }
  if (type === "sources") {
    const data = await sources(r);
    return { columns: ["Source", "Visitors", "Visits", "Leads", "Conversion %", "Bounce %"], rows: data.sources.map((s) => [s.source, s.visitors, s.visits, s.leads, s.conversion_rate, s.bounce_rate]) };
  }

  const match = { created_at: { $gte: r.start, $lt: r.end }, inquiry_type: "contact" as const };
  if (type === "contacts") {
    const docs = await Inquiry.find(match).sort({ created_at: -1 }).limit(10_000).lean();
    return {
      columns: ["Reference", "Received (UTC)", "Name", "Email", "Company", "Project type", "Status", "Source", "Landing page"],
      rows: docs.map((i) => [i.reference, when(i.created_at), i.full_name, i.email, i.company, i.topic, i.status, i.referrer_source || "Not tracked", i.landing_page]),
    };
  }
  const grouped = await Inquiry.aggregate<{ _id: { source: string; status: string }; n: number }>([
    { $match: match },
    { $group: { _id: { source: "$referrer_source", status: "$status" }, n: { $sum: 1 } } },
  ]);
  const statuses = ["new", "contacted", "in_discussion", "converted", "rejected", "spam"];
  const names = [...new Set(grouped.map((g) => g._id.source || "Not tracked"))];
  return {
    columns: ["Source", "Leads", "New", "Contacted", "In discussion", "Converted", "Rejected", "Spam", "Converted %"],
    rows: names.map((name) => {
      const counts = statuses.map((s) => grouped.filter((g) => (g._id.source || "Not tracked") === name && g._id.status === s).reduce((a, g) => a + g.n, 0));
      const total = counts.reduce((a, b) => a + b, 0) - counts[5]!;
      return [name, total, ...counts, total ? Math.round((counts[3]! / total) * 1000) / 10 : 0];
    }),
  };
}
