"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rangeQuery, useRange } from "@/components/shell";
import { place } from "@/components/timeline";
import { Badge, Card, Load, Pager, Table, Title } from "@/components/ui";
import { useApi, type Page } from "@/lib/api";
import { dateTime, duration, num } from "@/lib/format";

interface Visitor { id: string; consented: boolean; country: string; region: string; city: string; device: string; browser: string; os: string; first_seen: string; last_seen: string; visits: number; page_views: number; total_seconds: number; source: string }

export default function VisitorsPage() {
  const range = rangeQuery(useRange());
  const [filters, setFilters] = useState({ search: "", device: "", source: "", consented: "", returning: "" });
  const [order, setOrder] = useState("-last_seen");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [range]);
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const state = useApi<Page<Visitor>>(`/manage/analytics/visitors?${range}&${query}&ordering=${order}&page=${page}&page_size=25`);
  const set = (key: keyof typeof filters, value: string) => { setFilters({ ...filters, [key]: value }); setPage(1); };
  const select = (key: keyof typeof filters, title: string, options: string[][]) => (
    <select className="input !w-auto" aria-label={title} value={filters[key]} onChange={(e) => set(key, e.target.value)}>
      <option value="">{title}: all</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  return (
    <>
      <Title note="Anonymous ids. A person is only known if they send the contact form.">Visitors</Title>
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <input className="input !w-56" placeholder="Search id, city or country code" aria-label="Search visitors" value={filters.search} onChange={(e) => set("search", e.target.value)} />
          {select("device", "Device", [["Desktop", "Desktop"], ["Mobile", "Mobile"], ["Tablet", "Tablet"]])}
          {select("source", "Source", ["Direct", "Google", "Facebook", "LinkedIn", "Instagram", "Referral", "Campaign"].map((s) => [s, s]))}
          {select("consented", "Consent", [["true", "Accepted"], ["false", "Cookieless"]])}
          {select("returning", "Visits", [["true", "More than one"]])}
        </div>
        <Load state={state}>
          {(data) => (
            <>
              <Table
                rows={data.results}
                keyOf={(v) => v.id}
                order={order}
                onOrder={(o) => { setOrder(o); setPage(1); }}
                empty="No visitors match."
                columns={[
                  { label: "Visitor", cell: (v) => <><Link className="font-medium text-accent" href={`/visitors/${v.id}`}>{v.id.slice(0, 10)}</Link> {v.consented ? <Badge tone="green">accepted</Badge> : <Badge>cookieless</Badge>}</> },
                  { label: "Location", sort: "country", cell: place },
                  { label: "Device", cell: (v) => `${v.device} · ${v.browser} · ${v.os}` },
                  { label: "Source", cell: (v) => v.source },
                  { label: "Visits", sort: "visits", right: true, cell: (v) => num(v.visits) },
                  { label: "Pages", sort: "page_views", right: true, cell: (v) => num(v.page_views) },
                  { label: "Time", sort: "total_seconds", right: true, cell: (v) => duration(v.total_seconds) },
                  { label: "First visit", sort: "first_seen", cell: (v) => dateTime(v.first_seen) },
                  { label: "Last visit", sort: "last_seen", cell: (v) => dateTime(v.last_seen) },
                ]}
              />
              <Pager page={data.page} pages={data.total_pages} count={data.count} onPage={setPage} />
            </>
          )}
        </Load>
      </Card>
    </>
  );
}
