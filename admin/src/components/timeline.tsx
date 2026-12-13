import Link from "next/link";
import type { ReactNode } from "react";
import { countryName, dateTime, duration, label } from "@/lib/format";
import { Badge, Empty } from "./ui";

export interface VisitorProfile {
  id: string;
  consented: boolean;
  country: string;
  region: string;
  city: string;
  device: string;
  browser: string;
  os: string;
  first_seen: string;
  last_seen: string;
  visits: number;
  page_views: number;
  total_seconds: number;
  avg_session_seconds: number;
  source: string;
  referrer: string;
  projects_explored: { slug: string; name: string }[];
  sessions: {
    id: string;
    started_at: string;
    seconds: number;
    source: string;
    referrer: string;
    campaign: string;
    converted: boolean;
    events: { type: string; at: string; path: string; page_type: string; slug: string; title: string; seconds: number }[];
  }[];
  leads: { id: string; reference: string; name: string; status: string; created_at: string }[];
}

export const place = (v: { city: string; region: string; country: string }) => [v.city || v.region, countryName(v.country)].filter(Boolean).join(", ");

const PAGES: Record<string, string> = { home: "Homepage", projects: "Projects page", services: "Services page", about: "About page", contact: "Contact page", blog: "Blog", legal: "Legal page" };
const ACTIONS: Record<string, string> = { contact_click: "Clicked a contact button", email_click: "Clicked the email address", whatsapp_click: "Clicked WhatsApp", phone_click: "Clicked the phone number", cta_click: "Clicked a project call to action", form_start: "Started the contact form", form_submit: "Submitted the contact form" };

function describe(e: VisitorProfile["sessions"][number]["events"][number]) {
  if (e.type !== "pageview") return ACTIONS[e.type] ?? label(e.type);
  if (e.page_type === "project") return `Viewed project: ${e.title || e.slug || "unknown"}`;
  if (e.page_type === "service" || e.page_type === "post") return `Viewed ${e.page_type === "post" ? "article" : "service"}: ${e.slug}`;
  return `Opened ${PAGES[e.page_type] ?? e.path}`;
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm md:grid-cols-3">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium break-words">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ profile }: { profile: VisitorProfile }) {
  if (!profile.sessions.length) return <Empty>No activity recorded.</Empty>;
  return (
    <div className="space-y-6">
      {profile.sessions.map((s) => (
        <div key={s.id}>
          <p className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium">
            {dateTime(s.started_at)}
            <Badge>{s.source}{s.referrer ? ` · ${s.referrer}` : ""}</Badge>
            {s.campaign && <Badge tone="blue">{s.campaign}</Badge>}
            <Badge>{duration(s.seconds)} engaged</Badge>
            {s.converted && <Badge tone="green">Sent the contact form</Badge>}
          </p>
          <ol className="ml-2 border-l border-line">
            {s.events.map((e, i) => (
              <li key={i} className="relative py-1.5 pl-5 text-sm before:absolute before:top-3 before:-left-[5px] before:size-2.5 before:rounded-full before:bg-data">
                {describe(e)}
                <span className="text-muted"> · {new Date(e.at).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka" })}{e.type === "pageview" && e.seconds ? ` · ${duration(e.seconds)}` : ""}</span>
                {e.type === "pageview" && e.page_type === "project" && e.slug && <Link className="ml-2 text-accent" href={`/projects/${e.slug}`}>analytics</Link>}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
