"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Facts, Timeline, place, type VisitorProfile } from "@/components/timeline";
import { Card, Load, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { dateTime, duration, label, num } from "@/lib/format";

export default function VisitorPage() {
  const { id } = useParams<{ id: string }>();
  const state = useApi<VisitorProfile>(`/manage/analytics/visitors/${encodeURIComponent(id)}`);
  return (
    <>
      <Title note={id}>Visitor</Title>
      <Load state={state}>
        {(v) => (
          <>
            <Card title="Basic information">
              <Facts items={[["Location (approximate)", place(v)], ["Device", v.device], ["Browser", v.browser], ["Operating system", v.os], ["First source", [v.source, v.referrer].filter(Boolean).join(" · ")], ["Consent", v.consented ? "Accepted: return visits are recognised" : "Cookieless: this id lasts one day"]]} />
            </Card>
            <Card title="Visits">
              <Facts items={[["First visit", dateTime(v.first_seen)], ["Last visit", dateTime(v.last_seen)], ["Total visits", num(v.visits)], ["Page views", num(v.page_views)], ["Total time", duration(v.total_seconds)], ["Average session", duration(v.avg_session_seconds)]]} />
            </Card>
            {v.leads.length > 0 && (
              <Card title="Enquiries from this visitor">
                <ul className="space-y-1 text-sm">
                  {v.leads.map((l) => <li key={l.id}><Link className="text-accent" href={`/leads/${l.id}`}>{l.reference} · {l.name}</Link> <span className="text-muted">{label(l.status)} · {dateTime(l.created_at)}</span></li>)}
                </ul>
              </Card>
            )}
            <Card title="Activity history"><Timeline profile={v} /></Card>
          </>
        )}
      </Load>
    </>
  );
}
