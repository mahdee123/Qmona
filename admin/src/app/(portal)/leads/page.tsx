"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, Card, Load, Pager, Table, Title } from "@/components/ui";
import { useApi, type Page } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { STATUSES, statusLabel, statusTone } from "@/lib/leads";

interface Lead { id: string; full_name: string; email: string; company: string; topic: string; subject: string; status: string; is_read: boolean; assigned_to: { name: string } | null; referrer_source: string; created_at: string }

export default function LeadsPage() {
  const [filters, setFilters] = useState({ inquiry_type: "contact", search: "", status: "", topic: "", date_from: "", date_to: "", archived: "false" });
  const [order, setOrder] = useState("-created_at");
  const [page, setPage] = useState(1);
  const options = useApi<{ options: { inquiry_topic?: { label: string }[] } }>("/forms/options");
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const state = useApi<Page<Lead>>(`/manage/inquiries?${query}&ordering=${order}&page=${page}&page_size=25`);
  const set = (key: keyof typeof filters, value: string) => { setFilters({ ...filters, [key]: value }); setPage(1); };
  return (
    <>
      <Title note="Every contact form sent from the website." actions={<a className="btn" href={`/api/v1/manage/inquiries/export?${query}`}><Download size={15} /> Export CSV</a>}>Leads</Title>
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <input className="input !w-60" placeholder="Search name, email or company" aria-label="Search leads" value={filters.search} onChange={(e) => set("search", e.target.value)} />
          <select className="input !w-auto" aria-label="Status" value={filters.status} onChange={(e) => set("status", e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className="input !w-auto" aria-label="Project type" value={filters.topic} onChange={(e) => set("topic", e.target.value)}>
            <option value="">All project types</option>
            {options.data?.options.inquiry_topic?.map((o) => <option key={o.label}>{o.label}</option>)}
          </select>
          <input type="date" className="input !w-auto" aria-label="Submitted from" value={filters.date_from} onChange={(e) => set("date_from", e.target.value)} />
          <input type="date" className="input !w-auto" aria-label="Submitted until" value={filters.date_to} onChange={(e) => set("date_to", e.target.value)} />
          <select className="input !w-auto" aria-label="Form" value={filters.inquiry_type} onChange={(e) => set("inquiry_type", e.target.value)}>
            <option value="contact">Contact enquiries</option>
            <option value="support">Support requests</option>
          </select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.archived === "true"} onChange={(e) => set("archived", e.target.checked ? "true" : "false")} /> Archived</label>
        </div>
        <Load state={state}>
          {(data) => (
            <>
              <Table rows={data.results} keyOf={(l) => l.id} order={order} onOrder={(o) => { setOrder(o); setPage(1); }} empty="No leads match." columns={[
                { label: "Name", sort: "full_name", cell: (l) => <><Link className={`text-accent ${l.is_read ? "" : "font-bold"}`} href={`/leads/${l.id}`}>{l.full_name}</Link><span className="block text-xs text-muted">{l.email}</span></> },
                { label: "Company", cell: (l) => l.company || "—" },
                { label: "Project type", cell: (l) => l.topic || l.subject || "—" },
                { label: "Status", sort: "status", cell: (l) => <Badge tone={statusTone(l.status)}>{statusLabel(l.status)}</Badge> },
                { label: "Source", cell: (l) => l.referrer_source || "Not tracked" },
                { label: "Assigned to", cell: (l) => l.assigned_to?.name ?? "—" },
                { label: "Submitted", sort: "created_at", cell: (l) => dateTime(l.created_at) },
              ]} />
              <Pager page={data.page} pages={data.total_pages} count={data.count} onPage={setPage} />
            </>
          )}
        </Load>
      </Card>
    </>
  );
}
