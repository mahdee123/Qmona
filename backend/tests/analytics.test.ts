import { randomUUID } from "node:crypto";
import request from "supertest";
import type { Express } from "express";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Client, buildApp, loggedIn, resetDatabase, startDatabase, stopDatabase } from "./helpers.js";

const { AnalyticsEvent, VisitSession, Visitor } = await import("../src/modules/analytics/analytics.model.js");
const { Inquiry } = await import("../src/modules/inquiries/inquiries.model.js");
const { FormOption } = await import("../src/modules/cms/cms.model.js");
const { applyRetention } = await import("../src/modules/analytics/retention.js");
const { classifySource, describeClient } = await import("../src/modules/analytics/classify.js");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const ORIGIN = "http://localhost:3000";

let app: Express;
beforeAll(async () => {
  await startDatabase();
  app = buildApp();
});
afterAll(stopDatabase);
beforeEach(resetDatabase);

type Agent = ReturnType<typeof request.agent>;
const view = (path: string, page_type: string, slug = "", id = randomUUID()) => ({ id, type: "pageview", path, page_type, slug });
const send = (agent: Agent, events: object[], extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  agent.post("/api/v1/collect").set({ Origin: ORIGIN, "User-Agent": UA, "CF-IPCountry": "BD", "cf-ipcity": "Dhaka", ...headers }).send({ consent: "unset", events, ...extra });

describe("collecting", () => {
  it("counts a cookieless visit once, ignoring repeats of the same event", async () => {
    const agent = request.agent(app);
    const first = view("/", "home");
    const res = await send(agent, [first]);
    expect(res.status).toBe(204);
    expect(res.headers["set-cookie"]).toBeUndefined();
    await send(agent, [first]);
    await send(agent, [view("/projects", "projects")]);
    expect(await Visitor.countDocuments()).toBe(1);
    const session = await VisitSession.findOne().lean();
    expect(session).toMatchObject({ pageviews: 2, country: "BD", city: "Dhaka", device: "Desktop", browser: "Chrome", os: "Windows", source: "Direct" });
  });

  it("sets an id cookie only with consent, recognises a return visit and removes it on withdrawal", async () => {
    const agent = request.agent(app);
    const res = await send(agent, [view("/", "home")], { consent: "granted" });
    expect(String(res.headers["set-cookie"])).toMatch(/qm_vid=.*HttpOnly/);
    await VisitSession.updateMany({}, { $set: { last_at: new Date(Date.now() - 31 * 60_000) } });
    await send(agent, [view("/about", "about")], { consent: "granted" });
    expect(await Visitor.countDocuments()).toBe(1);
    expect((await VisitSession.find().sort({ started_at: 1 }).lean()).map((s) => s.is_returning)).toEqual([false, true]);
    const withdrawn = await send(agent, [], { consent: "denied" });
    expect(String(withdrawn.headers["set-cookie"])).toMatch(/qm_vid=;/);
  });

  it("keeps the first page and source when the visitor accepts mid-visit", async () => {
    const agent = request.agent(app);
    await send(agent, [view("/", "home")], { referrer: "https://www.google.com/" });
    await send(agent, [], { consent: "granted" });
    await send(agent, [view("/about", "about")], { consent: "granted" });
    expect(await Visitor.countDocuments()).toBe(1);
    expect(await VisitSession.find().lean()).toMatchObject([{ consented: true, pageviews: 2, source: "Google", entry_path: "/" }]);
  });

  it("drops bots, automated browsers and signed-in staff, and rejects other origins and server-only events", async () => {
    const agent = request.agent(app);
    await send(agent, [view("/", "home")], {}, { "User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" });
    await send(agent, [view("/", "home")], { webdriver: true });
    const staff = await loggedIn(app, "super_admin");
    await staff.agent.post("/api/v1/collect").set({ Origin: ORIGIN, "User-Agent": UA }).send({ consent: "unset", events: [view("/", "home")] });
    expect((await send(agent, [view("/", "home")], {}, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await send(agent, [{ ...view("/", "home"), type: "form_submit" }])).status).toBe(400);
    expect(await Visitor.countDocuments()).toBe(0);
  });

  it("adds only the increase in engaged time", async () => {
    const agent = request.agent(app);
    const page = view("/project", "project", "pos-system");
    await send(agent, [page]);
    await AnalyticsEvent.updateOne({ eid: page.id }, { $set: { at: new Date(Date.now() - 60_000) } });
    for (const ms of [4_000, 9_000, 9_000]) await send(agent, [{ ...page, type: "engagement", engaged_ms: ms }]);
    expect((await VisitSession.findOne().lean())?.engaged_ms).toBe(9_000);
  });

  it("reads traffic sources and user agents", () => {
    expect(classifySource("", "https://www.google.com/search", []).source).toBe("Google");
    expect(classifySource("", "https://l.facebook.com/", []).source).toBe("Facebook");
    expect(classifySource("linkedin", "", []).source).toBe("LinkedIn");
    expect(classifySource("newsletter", "", []).source).toBe("Campaign");
    expect(classifySource("", "https://qmona.com/about", ["qmona.com"]).source).toBe("Direct");
    expect(describeClient("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile Safari/604.1")).toEqual({ device: "Mobile", browser: "Safari", os: "iOS" });
  });
});

describe("leads and reporting", () => {
  async function journey() {
    await FormOption.create({ kind: "inquiry_topic", value: "new-project", label: "New project", is_active: true });
    const visitor = await Client.create(app);
    const browse = (events: object[]) => send(visitor.agent, events, { consent: "granted", referrer: "https://www.google.com/" });
    await browse([view("/", "home")]);
    await browse([view("/project", "project", "pos-system")]);
    await browse([view("/contact", "contact")]);
    const res = await visitor.post("/api/v1/inquiries").set("User-Agent", UA).send({
      inquiry_type: "contact", full_name: "Lead Person", email: "lead@example.test", company: "=Evil", topic: "new-project",
      message: "We would like to talk about a new project.", privacy_acknowledged: true,
    });
    expect(res.status).toBe(201);
    // A second visitor who leaves straight away.
    await send(request.agent(app), [view("/", "home")], {}, { "User-Agent": `${UA} Edg/130.0`, "CF-IPCountry": "US", "cf-ipcity": "" });
  }

  it("links the lead to the visit and reports real figures", async () => {
    await journey();
    const lead = await Inquiry.findOne().lean();
    expect(lead).toMatchObject({ referrer_source: "Google", landing_page: "/" });
    expect(lead?.visitor_id).toBeTruthy();

    const staff = await loggedIn(app, "inquiry_manager");
    const { metrics, series } = (await staff.get("/api/v1/manage/analytics/overview")).body;
    expect(metrics).toMatchObject({ visitors: 2, unique_visitors: 2, page_views: 4, project_views: 1, submissions: 1, new_leads: 1, bounce_rate: 50, conversion_rate: 50 });
    expect(series).toHaveLength(30);

    const projects = (await staff.get("/api/v1/manage/analytics/projects")).body.projects;
    expect(projects[0]).toMatchObject({ slug: "pos-system", views: 1, top_source: "Google", conversion_rate: 100 });
    const places = (await staff.get("/api/v1/manage/analytics/locations")).body;
    expect(places.countries.map((c: { country: string }) => c.country).sort()).toEqual(["BD", "US"]);
    const sources = (await staff.get("/api/v1/manage/analytics/sources")).body.sources;
    expect(sources.find((s: { source: string }) => s.source === "Google")).toMatchObject({ visits: 1, leads: 1, conversion_rate: 100 });
    expect((await staff.get("/api/v1/manage/analytics/pages")).status).toBe(200);

    const profile = (await staff.get(`/api/v1/manage/analytics/visitors/${lead!.visitor_id}`)).body;
    expect(profile.sessions[0].events.map((e: { type: string }) => e.type)).toEqual(["pageview", "pageview", "pageview", "form_submit"]);
    expect(profile.leads[0].name).toBe("Lead Person");
    expect((await staff.get("/api/v1/manage/analytics/visitors?country=BD")).body.count).toBe(1);

    for (const type of ["daily", "weekly", "monthly", "countries", "projects", "contacts", "leads", "sources"]) {
      expect((await staff.get(`/api/v1/manage/reports/${type}`)).status, type).toBe(200);
    }
    const csv = await staff.get("/api/v1/manage/reports/contacts?format=csv");
    expect(csv.text).toContain(`"'=Evil"`);
    expect((await staff.get("/api/v1/manage/analytics/overview?from=2020-01-01&to=2020-01-31")).body.metrics.visitors).toBe(0);
    expect((await staff.get("/api/v1/manage/notifications")).body.unread).toBe(1);
    expect((await staff.get("/api/v1/manage/analytics/settings")).status).toBe(403);
  });

  it("does not link a sender who switched analytics off", async () => {
    await journey();
    await Inquiry.deleteMany({});
    const other = await Client.create(app);
    await send(other.agent, [view("/contact", "contact")], { consent: "granted" });
    await other.post("/api/v1/inquiries").send({
      inquiry_type: "contact", full_name: "Private Person", email: "p@example.test", topic: "new-project",
      message: "Please do not track this visit.", privacy_acknowledged: true, analytics_opt_out: true,
    });
    expect((await Inquiry.findOne().lean())?.visitor_id).toBe("");
  });

  it("keeps analytics away from content editors and lets the owner change settings", async () => {
    const editor = await loggedIn(app, "content_editor");
    expect((await editor.get("/api/v1/manage/analytics/overview")).status).toBe(403);
    const owner = await loggedIn(app, "super_admin");
    const bad = await owner.patch("/api/v1/manage/analytics/settings").send({ excluded_ips: ["nope"] });
    expect(bad.status).toBe(400);
    const saved = await owner.patch("/api/v1/manage/analytics/settings").send({ tracking_enabled: false, retention_months: 6 });
    expect(saved.body).toMatchObject({ tracking_enabled: false, retention_months: 6, email_new_lead: true });
    await send(request.agent(app), [view("/", "home")]);
    expect(await Visitor.countDocuments()).toBe(0);
  });

  it("deletes data past the retention period", async () => {
    await send(request.agent(app), [view("/", "home")]);
    const future = new Date();
    future.setUTCMonth(future.getUTCMonth() + 20);
    expect(await applyRetention(future)).toEqual({ events: 1, sessions: 1, visitors: 1 });
  });
});
