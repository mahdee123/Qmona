"use client";

import { useState } from "react";
import { Trend } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Stat, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { day, duration, num, percent } from "@/lib/format";

interface Row { date: string; visitors: number; unique_visitors: number; page_views: number; project_views: number; submissions: number }
interface Overview {
  metrics: { visitors: number; unique_visitors: number; returning_visitors: number; consented_share: number; page_views: number; project_views: number; submissions: number; new_leads: number; avg_session_seconds: number; bounce_rate: number; conversion_rate: number; interactions: Record<string, number> };
  series: Row[];
}
const SERIES = [["visitors", "Visits"], ["unique_visitors", "Unique visitors"], ["page_views", "Page views"], ["project_views", "Project views"], ["submissions", "Submissions"]] as const;
const CLICKS = [["contact_click", "Contact button"], ["email_click", "Email"], ["whatsapp_click", "WhatsApp"], ["phone_click", "Phone"], ["cta_click", "Project CTA"], ["form_start", "Form started"], ["form_submit", "Form submitted"]] as const;

export default function OverviewPage() {
  const state = useApi<Overview>(`/manage/analytics/overview?${rangeQuery(useRange())}`);
  const [field, setField] = useState<(typeof SERIES)[number][0]>("visitors");
  const name = SERIES.find((s) => s[0] === field)![1];
  return (
    <>
      <Title note="Measured on qmona.com. Days are Dhaka time.">Overview</Title>
      <Load state={state}>
        {({ metrics: m, series }) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <Stat label="Total visitors" value={num(m.visitors)} hint="Visits (sessions)" />
              <Stat label="Unique visitors" value={num(m.unique_visitors)} hint={`Estimated without consent; ${m.consented_share}% of visits accepted`} />
              <Stat label="Page views" value={num(m.page_views)} hint="Pages opened" />
              <Stat label="Project views" value={num(m.project_views)} hint="Project pages opened" />
              <Stat label="Form submissions" value={num(m.submissions)} hint="Contact enquiries received" />
              <Stat label="New leads" value={num(m.new_leads)} hint="Still marked New" />
              <Stat label="Returning visitors" value={num(m.returning_visitors)} hint="Only visitors who accepted" />
              <Stat label="Avg. session" value={duration(m.avg_session_seconds)} hint="Time the page was visible" />
              <Stat label="Bounce rate" value={percent(m.bounce_rate)} hint="One page, no action, under 10s" />
              <Stat label="Conversion rate" value={percent(m.conversion_rate)} hint="Visits that sent the form" />
            </div>
            <Card title={name} actions={<select className="input !w-auto" aria-label="Chart metric" value={field} onChange={(e) => setField(e.target.value as typeof field)}>{SERIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}>
              <Trend data={series} field={field} name={name} />
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted">Show as table</summary>
                <Table rows={series} keyOf={(r) => r.date} columns={[{ label: "Date", cell: (r: Row) => day(r.date), sort: (r: Row) => r.date }, ...SERIES.map(([key, title]) => ({ label: title, right: true, cell: (r: Row) => num(r[key]), sort: (r: Row) => r[key] }))]} />
              </details>
            </Card>
            <Card title="Actions taken">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
                {CLICKS.map(([key, title]) => (
                  <div key={key}><p className="text-sm text-muted">{title}</p><p className="text-xl font-semibold">{num(m.interactions[key])}</p></div>
                ))}
              </div>
            </Card>
          </>
        )}
      </Load>
    </>
  );
}
