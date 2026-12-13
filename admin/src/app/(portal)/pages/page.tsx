"use client";

import { Bars } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { duration, label, num } from "@/lib/format";

interface Row { views: number; unique_visitors: number; avg_seconds: number }
interface Pages { types: (Row & { page_type: string })[]; paths: (Row & { path: string; entries: number | null; exits: number | null })[] }
const NAMES: Record<string, string> = { home: "Homepage", projects: "Project listing", project: "Project details", services: "Services", service: "Service details", about: "About", contact: "Contact", blog: "Blog", post: "Blog articles", legal: "Legal" };

export default function PagesPage() {
  const state = useApi<Pages>(`/manage/analytics/pages?${rangeQuery(useRange())}`);
  return (
    <>
      <Title note="Which pages people open, how long they stay, where visits start and end.">Page Analytics</Title>
      <Load state={state}>
        {(data) => (
          <>
            <Card title="Views by page type"><Bars rows={data.types.map((t) => ({ label: NAMES[t.page_type] ?? label(t.page_type), value: t.views }))} /></Card>
            <Card title="All pages">
              <Table rows={data.paths} keyOf={(p) => p.path} columns={[
                { label: "Page", sort: (p) => p.path, cell: (p) => p.path },
                { label: "Views", right: true, sort: (p) => p.views, cell: (p) => num(p.views) },
                { label: "Unique", right: true, sort: (p) => p.unique_visitors, cell: (p) => num(p.unique_visitors) },
                { label: "Avg. time", right: true, sort: (p) => p.avg_seconds, cell: (p) => duration(p.avg_seconds) },
                { label: "Entries", right: true, sort: (p) => p.entries ?? -1, cell: (p) => (p.entries === null ? "—" : num(p.entries)) },
                { label: "Exits", right: true, sort: (p) => p.exits ?? -1, cell: (p) => (p.exits === null ? "—" : num(p.exits)) },
              ]} />
            </Card>
          </>
        )}
      </Load>
    </>
  );
}
