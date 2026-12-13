"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Facts, Timeline, place, type VisitorProfile } from "@/components/timeline";
import { Badge, Card, Load, Title } from "@/components/ui";
import { api, errorText, useApi } from "@/lib/api";
import { dateTime, num } from "@/lib/format";
import { STATUSES, statusLabel, statusTone } from "@/lib/leads";

interface Person { id: string; name: string }
interface Lead {
  reference: string; full_name: string; email: string; phone_country_code: string; phone: string; company: string; topic: string; subject: string;
  estimated_budget: string; estimated_timeline: string; message: string; status: string; is_archived: boolean;
  assigned_to: Person | null; notification_status: string; visitor_id: string; referrer_source: string; source_page: string; created_at: string;
  notes: { id: string; note: string; created_at: string; author: Person | null }[];
  status_history: { id: string; from_status: string; to_status: string; created_at: string; changed_by: Person | null }[];
}

export default function LeadPage() {
  const { id } = useParams<{ id: string }>();
  const state = useApi<Lead>(`/manage/inquiries/${encodeURIComponent(id)}`);
  const assignees = useApi<Person[]>("/manage/inquiries/assignees");
  const visitorId = state.data?.visitor_id;
  const visitor = useApi<VisitorProfile>(visitorId ? `/manage/analytics/visitors/${visitorId}` : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(path: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api(`/manage/inquiries/${id}${path}`, { method, body });
      state.reload();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const addNote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await act("/notes", "POST", { note: new FormData(form).get("note") })) form.reset();
  };

  return (
    <>
      <Title note={state.data?.reference}>{state.data?.full_name ?? "Lead"}</Title>
      {error && <p role="alert" className="card text-sm text-red-600">{error}</p>}
      <Load state={state}>
        {(lead) => (
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              <Card title="Original enquiry">
                <Facts items={[["Email", <a key="e" className="text-accent" href={`mailto:${lead.email}`}>{lead.email}</a>], ["Phone", `${lead.phone_country_code} ${lead.phone}`.trim() || "Not provided"], ["Company", lead.company || "Not provided"], ["Project type", lead.topic || lead.subject], ["Budget", lead.estimated_budget || "Not provided"], ["Timeline", lead.estimated_timeline || "Not provided"], ["Submitted", dateTime(lead.created_at)], ["Sent from page", lead.source_page], ["Email notification", lead.notification_status]]} />
                <p className="mt-4 rounded-lg bg-page p-4 text-sm whitespace-pre-wrap">{lead.message}</p>
              </Card>
              <Card title="Before they got in touch">
                {!lead.visitor_id ? (
                  <p className="text-sm text-muted">Not available: this sender&apos;s visit was not recorded (statistics off, blocked, or sent before tracking began).</p>
                ) : (
                  <Load state={visitor}>
                    {(v) => (
                      <>
                        <Facts items={[["Location (approximate)", place(v)], ["Device and browser", `${v.device} · ${v.browser} · ${v.os}`], ["First visit", dateTime(v.first_seen)], ["Total visits", num(v.visits)], ["Pages viewed", num(v.page_views)], ["Source", lead.referrer_source], ["Projects explored", v.projects_explored.map((p) => p.name).join(", ") || "None"], ["Form submitted", dateTime(lead.created_at)]]} />
                        <p className="text-sm">{!v.consented && <span className="text-muted">Cookieless visitor: only activity from that day is linked. </span>}<Link className="text-accent" href={`/visitors/${v.id}`}>Open visitor profile</Link></p>
                        <Timeline profile={v} />
                      </>
                    )}
                  </Load>
                )}
              </Card>
            </div>
            <div className="space-y-5">
              <Card title="Manage">
                <div className="space-y-3 text-sm">
                  <p>Current status: <Badge tone={statusTone(lead.status)}>{statusLabel(lead.status)}</Badge></p>
                  <label className="block">Change status
                    <select className="input mt-1" disabled={busy} value={lead.status} onChange={(e) => act("/status", "POST", { status: e.target.value })}>
                      {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                  <label className="block">Assigned to
                    <select className="input mt-1" disabled={busy} value={lead.assigned_to?.id ?? ""} onChange={(e) => act("", "PATCH", { assigned_to: e.target.value })}>
                      <option value="">Nobody</option>
                      {assignees.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </label>
                  <button className="btn w-full" disabled={busy} onClick={() => act("", "PATCH", { is_archived: !lead.is_archived })}>{lead.is_archived ? "Restore from archive" : "Archive"}</button>
                </div>
              </Card>
              <Card title="Internal notes">
                <form onSubmit={addNote} className="space-y-2">
                  <textarea className="input" name="note" rows={3} required maxLength={5000} aria-label="New note" />
                  <button className="btn btn-primary" disabled={busy}>Add note</button>
                </form>
                <ul className="mt-4 space-y-3 text-sm">
                  {lead.notes.map((n) => <li key={n.id}><p className="whitespace-pre-wrap">{n.note}</p><p className="text-xs text-muted">{n.author?.name ?? "Former user"} · {dateTime(n.created_at)}</p></li>)}
                </ul>
              </Card>
              {lead.status_history.length > 0 && (
                <Card title="Status history">
                  <ul className="space-y-2 text-sm">
                    {lead.status_history.map((h) => <li key={h.id}>{statusLabel(h.from_status)} → {statusLabel(h.to_status)}<span className="block text-xs text-muted">{h.changed_by?.name ?? "Former user"} · {dateTime(h.created_at)}</span></li>)}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        )}
      </Load>
    </>
  );
}
