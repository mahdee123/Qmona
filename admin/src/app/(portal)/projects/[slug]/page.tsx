"use client";

import { useParams } from "next/navigation";
import { Bars, Trend } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Stat, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { countryName, dateTime, duration, num, percent } from "@/lib/format";
import type { ProjectStats } from "@/lib/types";

interface Detail extends ProjectStats {
  series: { date: string; views: number; unique_visitors: number }[];
  countries: { country: string; visitors: number }[];
  sources: { source: string; views: number }[];
}

export default function ProjectPage() {
  const { slug } = useParams<{ slug: string }>();
  const state = useApi<Detail>(`/manage/analytics/projects/${encodeURIComponent(slug)}?${rangeQuery(useRange())}`);
  return (
    <>
      <Title note={slug}>{state.data?.name ?? "Project"}</Title>
      <Load state={state}>
        {(p) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="Total views" value={num(p.views)} hint="Times the page was opened" />
              <Stat label="Unique visitors" value={num(p.unique_visitors)} hint="Estimated without consent" />
              <Stat label="Returning visitors" value={num(p.returning_visitors)} hint="Only visitors who accepted" />
              <Stat label="Avg. time on project" value={duration(p.avg_seconds)} hint="Visible time per view" />
              <Stat label="Project → contact" value={percent(p.conversion_rate)} hint={`${p.conversions} viewing visits sent the form`} />
              <Stat label="Last viewed" value={<span className="text-base">{dateTime(p.last_viewed)}</span>} hint="Within the selected period" />
            </div>
            <Card title="Views over time"><Trend data={p.series} field="views" name="Views" /></Card>
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Visitors by country"><Bars rows={p.countries.map((c) => ({ label: countryName(c.country), value: c.visitors }))} /></Card>
              <Card title="Entry source of those views"><Bars rows={p.sources.map((s) => ({ label: s.source, value: s.views }))} /></Card>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
