"use client";

import { Bars } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { num, percent } from "@/lib/format";

interface Sources {
  sources: { source: string; visitors: number; visits: number; leads: number; conversion_rate: number; bounce_rate: number }[];
  campaigns: { source: string; medium: string; campaign: string; term: string; content: string; visits: number; conversions: number }[];
  referrers: { host: string; visits: number }[];
}

export default function SourcesPage() {
  const state = useApi<Sources>(`/manage/analytics/sources?${rangeQuery(useRange())}`);
  return (
    <>
      <Title note="Add utm_source, utm_medium and utm_campaign to the links you share to measure campaigns.">Traffic Sources</Title>
      <Load state={state}>
        {(data) => {
          const best = data.sources.filter((s) => s.leads).sort((a, b) => b.leads - a.leads || b.conversion_rate - a.conversion_rate)[0];
          return (
            <>
              {best && <p className="card text-sm">Most effective channel in this period: <strong>{best.source}</strong>, with {num(best.leads)} {best.leads === 1 ? "lead" : "leads"} ({percent(best.conversion_rate)} of its visits).</p>}
              <div className="grid gap-5 xl:grid-cols-2">
                <Card title="Visitors by source"><Bars rows={data.sources.map((s) => ({ label: s.source, value: s.visitors }))} /></Card>
                <Card title="Leads by source"><Bars rows={data.sources.map((s) => ({ label: s.source, value: s.leads }))} /></Card>
              </div>
              <Card title="Channel comparison">
                <Table rows={data.sources} keyOf={(s) => s.source} columns={[
                  { label: "Source", sort: (s) => s.source, cell: (s) => s.source },
                  { label: "Visitors", right: true, sort: (s) => s.visitors, cell: (s) => num(s.visitors) },
                  { label: "Visits", right: true, sort: (s) => s.visits, cell: (s) => num(s.visits) },
                  { label: "Leads", right: true, sort: (s) => s.leads, cell: (s) => num(s.leads) },
                  { label: "Conversion", right: true, sort: (s) => s.conversion_rate, cell: (s) => percent(s.conversion_rate) },
                  { label: "Bounce", right: true, sort: (s) => s.bounce_rate, cell: (s) => percent(s.bounce_rate) },
                ]} />
              </Card>
              <Card title="Campaigns (UTM)">
                <Table rows={data.campaigns} keyOf={(_, i) => String(i)} empty="No tagged links were used in this period." columns={[
                  { label: "Source", cell: (c) => c.source || "—" },
                  { label: "Medium", cell: (c) => c.medium || "—" },
                  { label: "Campaign", cell: (c) => c.campaign || "—" },
                  { label: "Term", cell: (c) => c.term || "—" },
                  { label: "Content", cell: (c) => c.content || "—" },
                  { label: "Visits", right: true, sort: (c) => c.visits, cell: (c) => num(c.visits) },
                  { label: "Enquiries", right: true, sort: (c) => c.conversions, cell: (c) => num(c.conversions) },
                ]} />
              </Card>
              <Card title="Referring websites">
                <Table rows={data.referrers} keyOf={(r) => r.host} empty="No referring websites in this period." columns={[{ label: "Website", cell: (r) => r.host }, { label: "Visits", right: true, sort: (r) => r.visits, cell: (r) => num(r.visits) }]} />
              </Card>
            </>
          );
        }}
      </Load>
    </>
  );
}
