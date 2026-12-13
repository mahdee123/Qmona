"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, type ReactNode } from "react";

export function Title({ children, note, actions }: { children: ReactNode; note?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">{children}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export const Empty = ({ children = "No data for this period yet." }: { children?: ReactNode }) => <p className="p-6 text-center text-sm text-muted">{children}</p>;

/** Loading and error states for a request; renders children once data is there. */
export function Load<T>({ state, children }: { state: { data?: T; error?: string; loading: boolean; reload: () => void }; children: (data: T) => ReactNode }) {
  if (state.error)
    return (
      <div className="card text-center">
        <p role="alert" className="mb-3 text-sm text-red-600">{state.error}</p>
        <button className="btn" onClick={state.reload}>Try again</button>
      </div>
    );
  if (!state.data) return <div className="card"><Empty>Loading…</Empty></div>;
  return <div className={`space-y-5 transition-opacity ${state.loading ? "opacity-60" : ""}`}>{children(state.data)}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint: string }) {
  return (
    <div className="card !p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "green" | "amber" | "blue" | "red" }) {
  const tones = { gray: "bg-page text-muted", green: "bg-green-100 text-green-800", amber: "bg-amber-100 text-amber-800", blue: "bg-blue-100 text-blue-800", red: "bg-red-100 text-red-800" };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export interface Column<T> {
  label: string;
  cell: (row: T) => ReactNode;
  /** Enables sorting. A function sorts in the browser; a string is the server's ordering key. */
  sort?: ((row: T) => string | number) | string;
  right?: boolean;
}

export function Table<T>({ columns, rows, keyOf, order, onOrder, empty }: { columns: Column<T>[]; rows: T[]; keyOf: (row: T, i: number) => string; order?: string; onOrder?: (order: string) => void; empty?: string }) {
  const [local, setLocal] = useState("");
  const current = onOrder ? (order ?? "") : local;
  const field = current.replace(/^-/, "");
  const desc = current.startsWith("-");
  const idOf = (c: Column<T>) => (typeof c.sort === "string" ? c.sort : c.label);
  const active = columns.find((c) => c.sort && idOf(c) === field);
  const get = !onOrder && active && typeof active.sort === "function" ? active.sort : null;
  const sorted = get
    ? [...rows].sort((a, b) => {
        const x = get(a);
        const y = get(b);
        return (typeof x === "number" ? x - Number(y) : x.localeCompare(String(y))) * (desc ? -1 : 1);
      })
    : rows;
  const toggle = (id: string) => (onOrder ?? setLocal)(field === id && desc ? id : `-${id}`);

  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted">
            {columns.map((c) => (
              <th key={c.label} aria-sort={field === idOf(c) ? (desc ? "descending" : "ascending") : undefined} className={`px-3 py-2 font-medium whitespace-nowrap ${c.right ? "text-right" : ""}`}>
                {c.sort ? (
                  <button className="inline-flex cursor-pointer items-center gap-1" onClick={() => toggle(idOf(c))}>
                    {c.label}
                    {field === idOf(c) && (desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, i) => (
            <tr key={keyOf(row, i)} className="border-b border-line last:border-0 hover:bg-page">
              {columns.map((c) => <td key={c.label} className={`px-3 py-2.5 ${c.right ? "text-right tabular-nums" : ""}`}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pages, count, onPage }: { page: number; pages: number; count: number; onPage: (page: number) => void }) {
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-muted">
      <span>{count} total</span>
      <span className="flex items-center gap-2">
        <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        Page {page} of {pages}
        <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </span>
    </div>
  );
}
