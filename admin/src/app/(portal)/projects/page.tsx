"use client";

import Link from "next/link";
import { Bars, Trend } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { dateTime, duration, num, percent } from "@/lib/format";
import type { ProjectStats } from "@/lib/types";

export default function ProjectsPage() {
  const state = useApi<{ projects: ProjectStats[]; series: { date: string; views: number }[] }>(`/manage/analytics/projects?${rangeQuery(useRange())}`);
  return (
    <>
      <Title note="Select a project to see its own analytics.">Projects Analytics</Title>
      <Load state={state}>
        {({ projects, series }) => (
          <>
            <Card title="Project views over time"><Trend data={series} field="views" name="Project views" /></Card>
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Most viewed"><Bars rows={projects.slice(0, 5).map((p) => ({ label: p.name, value: p.views }))} /></Card>
              <Card title="Least viewed">
                <ul className="space-y-2 text-sm">
                  {projects.slice(-5).reverse().map((p) => <li key={p.slug} className="flex justify-between gap-3"><Link className="truncate text-accent" href={`/projects/${p.slug}`}>{p.name}</Link><span className="tabular-nums">{num(p.views)}</span></li>)}
                </ul>
              </Card>
            </div>
            <Card title="All projects">
              <Table rows={projects} keyOf={(p) => p.slug} empty="No published projects yet." columns={[
                { label: "Project", sort: (p) => p.name, cell: (p) => <><Link className="font-medium text-accent" href={`/projects/${p.slug}`}>{p.name}</Link><span className="block text-xs text-muted">{p.slug}</span></> },
                { label: "Views", right: true, sort: (p) => p.views, cell: (p) => num(p.views) },
                { label: "Unique", right: true, sort: (p) => p.unique_visitors, cell: (p) => num(p.unique_visitors) },
                { label: "Returning", right: true, sort: (p) => p.returning_visitors, cell: (p) => num(p.returning_visitors) },
                { label: "Avg. time", right: true, sort: (p) => p.avg_seconds, cell: (p) => duration(p.avg_seconds) },
                { label: "Top source", sort: (p) => p.top_source, cell: (p) => p.top_source || "—" },
                { label: "Project → contact", right: true, sort: (p) => p.conversion_rate, cell: (p) => `${num(p.conversions)} (${percent(p.conversion_rate)})` },
                { label: "Last viewed", sort: (p) => p.last_viewed ?? "", cell: (p) => dateTime(p.last_viewed) },
              ]} />
            </Card>
          </>
        )}
      </Load>
    </>
  );
}
