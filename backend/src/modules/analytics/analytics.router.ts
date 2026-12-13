import { Router, type Request } from "express";
import type { QueryFilter } from "mongoose";
import { z } from "zod";
import { ApiError } from "../../errors/api-error.js";
import { pageParams, paginated } from "../../lib/pagination.js";
import { escapeRegex, qs, qsBool } from "../../lib/query.js";
import { email } from "../../lib/validators.js";
import { requireInquiryManager, requireSuperAdmin } from "../../middleware/auth.js";
import { logAudit } from "../audit/audit.service.js";
import { Inquiry } from "../inquiries/inquiries.model.js";
import { csvCell } from "../inquiries/inquiries.service.js";
import { Project } from "../portfolio/portfolio.model.js";
import { AnalyticsEvent, VisitSession, Visitor, type VisitorAttrs } from "./analytics.model.js";
import { dateRange } from "./dates.js";
import { REPORT_TYPES, buildReport, type ReportType } from "./reports.js";
import { getSettings, saveSettings } from "./settings.service.js";
import { locations, overview, pages, projectDetail, projects, sources, timeseries, type Interval } from "./stats.service.js";

const settingsSchema = z.object({
  tracking_enabled: z.boolean().optional(),
  consent_banner: z.boolean().optional(),
  cookie_days: z.number().int().min(1).max(395).optional(),
  retention_months: z.number().int().min(1).max(60).optional(),
  excluded_ips: z.array(z.union([z.ipv4(), z.ipv6()], { message: "Enter valid IP addresses." })).max(100).optional(),
  email_new_lead: z.boolean().optional(),
  notification_emails: z.array(email).max(10).optional(),
  alert_daily_visitors: z.number().int().min(0).max(1_000_000).optional(),
  alert_by_email: z.boolean().optional(),
});

const visitorRow = (v: VisitorAttrs) => ({
  id: v.vid,
  consented: v.consented,
  country: v.country,
  region: v.region,
  city: v.city,
  device: v.device,
  browser: v.browser,
  os: v.os,
  first_seen: v.first_seen,
  last_seen: v.last_seen,
  visits: v.sessions,
  page_views: v.pageviews,
  total_seconds: Math.round(v.engaged_ms / 1000),
  source: v.first_source,
  referrer: v.first_referrer,
});

const SORTS: Record<string, string> = { last_seen: "last_seen", first_seen: "first_seen", visits: "sessions", page_views: "pageviews", total_seconds: "engaged_ms", country: "country" };

function visitorFilter(req: Request): QueryFilter<VisitorAttrs> {
  const range = dateRange(req);
  const filter: Record<string, unknown> = { last_seen: { $gte: range.start }, first_seen: { $lt: range.end } };
  for (const field of ["country", "device"] as const) if (qs(req, field)) filter[field] = qs(req, field);
  if (qs(req, "source")) filter.first_source = qs(req, "source");
  const consented = qsBool(req, "consented");
  if (consented !== null) filter.consented = consented;
  if (qsBool(req, "returning")) filter.sessions = { $gt: 1 };
  const search = qs(req, "search").slice(0, 100);
  if (search) {
    const re = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ vid: re }, { city: re }, { country: re }];
  }
  return filter as QueryFilter<VisitorAttrs>;
}

export function analyticsManageRoutes(manage: Router) {
  const router = Router();

  router.get("/settings", requireSuperAdmin, async (_req, res) => res.json(await getSettings()));
  router.patch("/settings", requireSuperAdmin, async (req, res) => {
    const changes = settingsSchema.parse(req.body ?? {});
    const saved = await saveSettings(changes);
    await logAudit({ req, action: "update", target_model: "AnalyticsSettings", details: changes });
    res.json(saved);
  });

  router.use(requireInquiryManager);

  router.get("/overview", async (req, res) => {
    const range = dateRange(req);
    const [metrics, series] = await Promise.all([overview(range), timeseries(range)]);
    res.json({ from: range.from, to: range.to, metrics, series });
  });
  router.get("/timeseries", async (req, res) => {
    const interval = (["day", "week", "month"].includes(qs(req, "interval")) ? qs(req, "interval") : "day") as Interval;
    res.json(await timeseries(dateRange(req), interval));
  });
  router.get("/locations", async (req, res) => res.json(await locations(dateRange(req))));
  router.get("/pages", async (req, res) => res.json(await pages(dateRange(req))));
  router.get("/sources", async (req, res) => res.json(await sources(dateRange(req))));
  router.get("/projects", async (req, res) => {
    const range = dateRange(req);
    const [list, series] = await Promise.all([projects(range), timeseries(range)]);
    res.json({ projects: list, series: series.map((s) => ({ date: s.date, views: s.project_views })) });
  });
  router.get("/projects/:slug", async (req, res) => {
    const data = await projectDetail(dateRange(req), String(req.params.slug));
    if (!data) throw ApiError.notFound();
    res.json(data);
  });

  router.get("/visitors", async (req, res) => {
    const filter = visitorFilter(req);
    const ordering = qs(req, "ordering") || "-last_seen";
    const field = SORTS[ordering.replace(/^-/, "")] ?? "last_seen";
    const { page, pageSize, skip } = pageParams(req);
    const [docs, count] = await Promise.all([
      Visitor.find(filter).sort({ [field]: ordering.startsWith("-") ? -1 : 1, _id: 1 }).skip(skip).limit(pageSize).lean(),
      Visitor.countDocuments(filter),
    ]);
    res.json(paginated(req, docs.map(visitorRow), count, page, pageSize));
  });

  router.get("/visitors/:vid", async (req, res) => {
    const visitor = await Visitor.findOne({ vid: String(req.params.vid) }).lean();
    if (!visitor) throw ApiError.notFound("No analytics data for this visitor. It may have been removed by data retention.");
    const [sessions, events, leads] = await Promise.all([
      VisitSession.find({ visitor: visitor._id }).sort({ started_at: -1 }).limit(100).lean(),
      AnalyticsEvent.find({ visitor: visitor._id }).sort({ at: -1 }).limit(500).lean(),
      Inquiry.find({ visitor_id: visitor.vid }, "reference full_name status created_at").sort({ created_at: -1 }).lean(),
    ]);
    const slugs = [...new Set(events.filter((e) => e.page_type === "project" && e.slug).map((e) => e.slug))];
    const titles = new Map((await Project.find({ slug: { $in: slugs } }, "title slug").lean()).map((p) => [p.slug, p.title]));
    res.json({
      ...visitorRow(visitor),
      avg_session_seconds: visitor.sessions ? Math.round(visitor.engaged_ms / visitor.sessions / 1000) : 0,
      projects_explored: slugs.map((slug) => ({ slug, name: titles.get(slug) ?? slug })),
      sessions: sessions.map((s) => ({
        id: String(s._id),
        started_at: s.started_at,
        seconds: Math.round(s.engaged_ms / 1000),
        page_views: s.pageviews,
        source: s.source,
        referrer: s.referrer_host,
        campaign: s.utm_campaign,
        entry_path: s.entry_path,
        converted: s.converted,
        events: events
          .filter((e) => String(e.session) === String(s._id))
          .reverse()
          .map((e) => ({ type: e.type, at: e.at, path: e.path, page_type: e.page_type, slug: e.slug, title: titles.get(e.slug) ?? "", target: e.target, seconds: Math.round(e.engaged_ms / 1000) })),
      })),
      leads: leads.map((l) => ({ id: String(l._id), reference: l.reference, name: l.full_name, status: l.status, created_at: l.created_at })),
    });
  });

  manage.use("/analytics", router);

  const reports = Router();
  reports.use(requireInquiryManager);
  reports.get("/:type", async (req, res) => {
    const type = String(req.params.type) as ReportType;
    if (!REPORT_TYPES.includes(type)) throw ApiError.notFound("Unknown report.");
    const range = dateRange(req);
    const report = await buildReport(type, range);
    if (qs(req, "format") !== "csv") return void res.json({ type, from: range.from, to: range.to, ...report });
    await logAudit({ req, action: "export", target_model: "Report", details: { type, from: range.from, to: range.to, rows: report.rows.length } });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="qmona-${type}-${range.from}-to-${range.to}.csv"`);
    res.send(`﻿${[report.columns, ...report.rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`);
  });
  manage.use("/reports", reports);
}
