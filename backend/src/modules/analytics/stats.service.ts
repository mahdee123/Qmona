import { Inquiry } from "../inquiries/inquiries.model.js";
import { Project } from "../portfolio/portfolio.model.js";
import { AnalyticsEvent, VisitSession } from "./analytics.model.js";
import { TZ, daysIn, type Range } from "./dates.js";

const BOUNCE_MS = 10_000;
const ratio = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
const sessionsIn = (r: Range) => ({ started_at: { $gte: r.start, $lt: r.end } });
const eventsIn = (r: Range) => ({ at: { $gte: r.start, $lt: r.end } });
const leadsIn = (r: Range) => ({ created_at: { $gte: r.start, $lt: r.end }, inquiry_type: "contact" as const, status: { $ne: "spam" as const } });
const bounced = { $and: [{ $lte: ["$pageviews", 1] }, { $eq: ["$interactions", 0] }, { $lt: ["$engaged_ms", BOUNCE_MS] }] };
const flag = (condition: unknown) => ({ $sum: { $cond: [condition, 1, 0] } });

interface Totals {
  visitors: number;
  unique: string[];
  returning: unknown[];
  consented: number;
  pageviews: number;
  engaged: number;
  bounces: number;
  converted: number;
}

export async function overview(r: Range) {
  const [[t], projectViews, submissions, newLeads, clicks] = await Promise.all([
    VisitSession.aggregate<Totals>([
      { $match: sessionsIn(r) },
      {
        $group: {
          _id: null,
          visitors: { $sum: 1 },
          unique: { $addToSet: "$visitor" },
          returning: { $addToSet: { $cond: ["$is_returning", "$visitor", "$$REMOVE"] } },
          consented: flag("$consented"),
          pageviews: { $sum: "$pageviews" },
          engaged: { $sum: "$engaged_ms" },
          bounces: flag(bounced),
          converted: flag("$converted"),
        },
      },
    ]),
    AnalyticsEvent.countDocuments({ ...eventsIn(r), type: "pageview", page_type: "project" }),
    Inquiry.countDocuments(leadsIn(r)),
    Inquiry.countDocuments({ ...leadsIn(r), status: "new" }),
    AnalyticsEvent.aggregate<{ _id: string; n: number }>([
      { $match: { ...eventsIn(r), type: { $ne: "pageview" } } },
      { $group: { _id: "$type", n: { $sum: 1 } } },
    ]),
  ]);
  const visitors = t?.visitors ?? 0;
  return {
    visitors,
    unique_visitors: t?.unique.length ?? 0,
    returning_visitors: t?.returning.length ?? 0,
    consented_share: ratio(t?.consented ?? 0, visitors),
    page_views: t?.pageviews ?? 0,
    project_views: projectViews,
    submissions,
    new_leads: newLeads,
    avg_session_seconds: visitors ? Math.round((t?.engaged ?? 0) / visitors / 1000) : 0,
    bounce_rate: ratio(t?.bounces ?? 0, visitors),
    conversion_rate: ratio(t?.converted ?? 0, visitors),
    interactions: Object.fromEntries(clicks.map((c) => [c._id, c.n])),
  };
}

export type Interval = "day" | "week" | "month";

export async function timeseries(r: Range, interval: Interval = "day") {
  const bucket = (field: string) => ({ $dateToString: { date: field, timezone: TZ, format: "%Y-%m-%d" } });
  const [sessions, projects, leads] = await Promise.all([
    VisitSession.aggregate<{ _id: string; visitors: number; unique: unknown[]; pageviews: number; converted: number }>([
      { $match: sessionsIn(r) },
      { $group: { _id: bucket("$started_at"), visitors: { $sum: 1 }, unique: { $addToSet: "$visitor" }, pageviews: { $sum: "$pageviews" }, converted: flag("$converted") } },
    ]),
    AnalyticsEvent.aggregate<{ _id: string; n: number }>([
      { $match: { ...eventsIn(r), type: "pageview", page_type: "project" } },
      { $group: { _id: bucket("$at"), n: { $sum: 1 } } },
    ]),
    Inquiry.aggregate<{ _id: string; n: number }>([{ $match: leadsIn(r) }, { $group: { _id: bucket("$created_at"), n: { $sum: 1 } } }]),
  ]);

  // Weeks start on Monday. Unique visitors are summed per day, so a week counts a person once per day.
  const periodOf = (day: string) => {
    if (interval === "month") return day.slice(0, 7);
    if (interval === "day") return day;
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  const rows = new Map<string, { date: string; visitors: number; unique_visitors: number; page_views: number; project_views: number; submissions: number; conversions: number }>();
  for (const day of daysIn(r)) {
    const key = periodOf(day);
    const row = rows.get(key) ?? { date: key, visitors: 0, unique_visitors: 0, page_views: 0, project_views: 0, submissions: 0, conversions: 0 };
    const s = sessions.find((x) => x._id === day);
    row.visitors += s?.visitors ?? 0;
    row.unique_visitors += s?.unique.length ?? 0;
    row.page_views += s?.pageviews ?? 0;
    row.conversions += s?.converted ?? 0;
    row.project_views += projects.find((x) => x._id === day)?.n ?? 0;
    row.submissions += leads.find((x) => x._id === day)?.n ?? 0;
    rows.set(key, row);
  }
  return [...rows.values()];
}

export async function locations(r: Range) {
  const group = (id: unknown) => VisitSession.aggregate<{ _id: Record<string, string> & string; visitors: unknown[]; visits: number }>([
    { $match: sessionsIn(r) },
    { $group: { _id: id as never, visitors: { $addToSet: "$visitor" }, visits: { $sum: 1 } } },
  ]);
  const [countries, cities] = await Promise.all([group("$country"), group({ country: "$country", region: "$region", city: "$city" })]);
  const total = countries.reduce((sum, c) => sum + c.visitors.length, 0);
  const sorted = <T extends { visitors: number }>(list: T[]) => list.sort((a, b) => b.visitors - a.visitors);
  return {
    total,
    countries: sorted(countries.map((c) => ({ country: String(c._id ?? ""), visitors: c.visitors.length, visits: c.visits, percentage: ratio(c.visitors.length, total) }))),
    cities: sorted(cities.filter((c) => c._id.city || c._id.region).map((c) => ({ country: c._id.country, region: c._id.region, city: c._id.city, visitors: c.visitors.length, visits: c.visits }))).slice(0, 100),
  };
}

interface SlugRow {
  _id: string;
  views: number;
  visitors: unknown[];
  returning: unknown[];
  sessions: unknown[];
  converted: unknown[];
  engaged: number;
  sources: string[];
  last: Date;
}

const topValue = (values: string[]) => {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
};

async function projectRows(r: Range, slug?: string) {
  return AnalyticsEvent.aggregate<SlugRow>([
    { $match: { ...eventsIn(r), type: "pageview", page_type: "project", slug: slug ?? { $ne: "" } } },
    { $lookup: { from: VisitSession.collection.name, localField: "session", foreignField: "_id", as: "s" } },
    { $unwind: "$s" },
    {
      $group: {
        _id: "$slug",
        views: { $sum: 1 },
        visitors: { $addToSet: "$visitor" },
        returning: { $addToSet: { $cond: ["$s.is_returning", "$visitor", "$$REMOVE"] } },
        sessions: { $addToSet: "$session" },
        converted: { $addToSet: { $cond: ["$s.converted", "$session", "$$REMOVE"] } },
        engaged: { $sum: "$engaged_ms" },
        sources: { $push: "$source" },
        last: { $max: "$at" },
      },
    },
  ]);
}

/** Every published project (including ones nobody opened) plus any viewed slug. */
export async function projects(r: Range, only?: string) {
  const [rows, docs] = await Promise.all([
    projectRows(r, only),
    Project.find(only ? { slug: only } : { publication_status: "Published" }, "title slug").lean(),
  ]);
  const titles = new Map(docs.map((d) => [d.slug, d.title]));
  const missing = rows.filter((row) => !titles.has(row._id)).map((row) => row._id);
  if (missing.length) for (const d of await Project.find({ slug: { $in: missing } }, "title slug").lean()) titles.set(d.slug, d.title);
  const bySlug = new Map(rows.map((row) => [row._id, row]));
  return [...new Set([...titles.keys(), ...bySlug.keys()])]
    .map((slug) => {
      const row = bySlug.get(slug);
      return {
        slug,
        name: titles.get(slug) ?? slug,
        views: row?.views ?? 0,
        unique_visitors: row?.visitors.length ?? 0,
        returning_visitors: row?.returning.length ?? 0,
        avg_seconds: row ? Math.round(row.engaged / row.views / 1000) : 0,
        top_source: row ? topValue(row.sources) : "",
        last_viewed: row?.last ?? null,
        conversions: row?.converted.length ?? 0,
        conversion_rate: ratio(row?.converted.length ?? 0, row?.sessions.length ?? 0),
      };
    })
    .sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));
}

export async function projectDetail(r: Range, slug: string) {
  const match = { ...eventsIn(r), type: "pageview" as const, page_type: "project" as const, slug };
  const [[summary], series, countries, sources] = await Promise.all([
    projects(r, slug),
    AnalyticsEvent.aggregate<{ _id: string; n: number; visitors: unknown[] }>([
      { $match: match },
      { $group: { _id: { $dateToString: { date: "$at", timezone: TZ, format: "%Y-%m-%d" } }, n: { $sum: 1 }, visitors: { $addToSet: "$visitor" } } },
    ]),
    AnalyticsEvent.aggregate<{ _id: string; visitors: unknown[] }>([{ $match: match }, { $group: { _id: "$country", visitors: { $addToSet: "$visitor" } } }]),
    AnalyticsEvent.aggregate<{ _id: string; n: number }>([{ $match: match }, { $group: { _id: "$source", n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
  ]);
  if (!summary) return null;
  return {
    ...summary,
    series: daysIn(r).map((date) => {
      const row = series.find((x) => x._id === date);
      return { date, views: row?.n ?? 0, unique_visitors: row?.visitors.length ?? 0 };
    }),
    countries: countries.map((c) => ({ country: c._id, visitors: c.visitors.length })).sort((a, b) => b.visitors - a.visitors),
    sources: sources.map((s) => ({ source: s._id, views: s.n })),
  };
}

export async function pages(r: Range) {
  const [types, paths, entries, exits] = await Promise.all([
    AnalyticsEvent.aggregate<{ _id: string; views: number; visitors: unknown[]; engaged: number }>([
      { $match: { ...eventsIn(r), type: "pageview" } },
      { $group: { _id: "$page_type", views: { $sum: 1 }, visitors: { $addToSet: "$visitor" }, engaged: { $sum: "$engaged_ms" } } },
    ]),
    AnalyticsEvent.aggregate<{ _id: { path: string; slug: string }; views: number; visitors: unknown[]; engaged: number }>([
      { $match: { ...eventsIn(r), type: "pageview" } },
      { $group: { _id: { path: "$path", slug: "$slug" }, views: { $sum: 1 }, visitors: { $addToSet: "$visitor" }, engaged: { $sum: "$engaged_ms" } } },
      { $sort: { views: -1 } },
      { $limit: 200 },
    ]),
    VisitSession.aggregate<{ _id: string; n: number }>([{ $match: sessionsIn(r) }, { $group: { _id: "$entry_path", n: { $sum: 1 } } }]),
    VisitSession.aggregate<{ _id: string; n: number }>([{ $match: sessionsIn(r) }, { $group: { _id: "$exit_path", n: { $sum: 1 } } }]),
  ]);
  const row = (x: { views: number; visitors: unknown[]; engaged: number }) => ({ views: x.views, unique_visitors: x.visitors.length, avg_seconds: Math.round(x.engaged / x.views / 1000) });
  const list = paths.map((p) => ({ path: p._id.slug ? `${p._id.path}?s=${p._id.slug}` : p._id.path, ...row(p) }));
  // Entries and exits are counted per path (without the project or article name).
  const count = (rows: { _id: string; n: number }[], path: string) => rows.find((x) => x._id === path.split("?")[0])?.n ?? 0;
  return {
    types: types.map((t) => ({ page_type: t._id, ...row(t) })).sort((a, b) => b.views - a.views),
    paths: list.map((p) => ({ ...p, entries: p.path.includes("?") ? null : count(entries, p.path), exits: p.path.includes("?") ? null : count(exits, p.path) })),
  };
}

export async function sources(r: Range) {
  const [rows, campaigns, referrers, leads] = await Promise.all([
    VisitSession.aggregate<{ _id: string; visits: number; visitors: unknown[]; converted: number; bounces: number }>([
      { $match: sessionsIn(r) },
      { $group: { _id: "$source", visits: { $sum: 1 }, visitors: { $addToSet: "$visitor" }, converted: flag("$converted"), bounces: flag(bounced) } },
    ]),
    VisitSession.aggregate<{ _id: Record<"source" | "medium" | "campaign" | "term" | "content", string>; visits: number; converted: number }>([
      { $match: { ...sessionsIn(r), $or: [{ utm_source: { $ne: "" } }, { utm_campaign: { $ne: "" } }] } },
      { $group: { _id: { source: "$utm_source", medium: "$utm_medium", campaign: "$utm_campaign", term: "$utm_term", content: "$utm_content" }, visits: { $sum: 1 }, converted: flag("$converted") } },
      { $sort: { visits: -1 } },
      { $limit: 100 },
    ]),
    VisitSession.aggregate<{ _id: string; visits: number }>([
      { $match: { ...sessionsIn(r), referrer_host: { $ne: "" } } },
      { $group: { _id: "$referrer_host", visits: { $sum: 1 } } },
      { $sort: { visits: -1 } },
      { $limit: 50 },
    ]),
    Inquiry.aggregate<{ _id: string; n: number }>([{ $match: leadsIn(r) }, { $group: { _id: "$referrer_source", n: { $sum: 1 } } }]),
  ]);
  const names = new Set([...rows.map((x) => x._id), ...leads.map((l) => l._id || "Not tracked")]);
  return {
    sources: [...names]
      .map((source) => {
        const row = rows.find((x) => x._id === source);
        return {
          source,
          visitors: row?.visitors.length ?? 0,
          visits: row?.visits ?? 0,
          leads: leads.find((l) => (l._id || "Not tracked") === source)?.n ?? 0,
          conversion_rate: ratio(row?.converted ?? 0, row?.visits ?? 0),
          bounce_rate: ratio(row?.bounces ?? 0, row?.visits ?? 0),
        };
      })
      .sort((a, b) => b.visits - a.visits),
    campaigns: campaigns.map((c) => ({ ...c._id, visits: c.visits, conversions: c.converted })),
    referrers: referrers.map((x) => ({ host: x._id, visits: x.visits })),
  };
}
