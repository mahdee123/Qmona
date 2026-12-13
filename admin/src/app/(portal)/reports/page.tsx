"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { countryName } from "@/lib/format";

const REPORTS = [["daily", "Daily visitors"], ["weekly", "Weekly visitors"], ["monthly", "Monthly visitors"], ["countries", "Visitors by country"], ["projects", "Project performance"], ["contacts", "Contact form submissions"], ["leads", "Lead conversion"], ["sources", "Traffic sources"]] as const;
interface Report { type: string; columns: string[]; rows: (string | number)[][] }

export default function ReportsPage() {
  const range = rangeQuery(useRange());
  const [type, setType] = useState<string>("daily");
  const state = useApi<Report>(`/manage/reports/${type}?${range}`);
  return (
    <>
      <Title note="Uses the date range above. CSV files open in Excel or Google Sheets." actions={<a className="btn" href={`/api/v1/manage/reports/${type}?${range}&format=csv`}><Download size={15} /> Export CSV</a>}>Reports</Title>
      <div className="flex flex-wrap gap-2">
        {REPORTS.map(([v, l]) => <button key={v} className={`btn ${v === type ? "btn-primary" : ""}`} aria-pressed={v === type} onClick={() => setType(v)}>{l}</button>)}
      </div>
      <Card>
        <Load state={state}>
          {(data) => (
            <Table key={data.type} rows={data.rows} keyOf={(_, i) => String(i)} columns={data.columns.map((c, i) => ({
              label: c,
              right: typeof data.rows[0]?.[i] === "number",
              sort: (row: (string | number)[]) => row[i] ?? "",
              cell: (row: (string | number)[]) => (c === "Country" && String(row[i]).length === 2 ? countryName(String(row[i])) : row[i]),
            }))} />
          )}
        </Load>
      </Card>
    </>
  );
}
