const TZ = "Asia/Dhaka";

export const num = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-US");
export const percent = (n: number) => `${n}%`;

export function duration(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export const dateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const day = (v: string) => new Date(`${v.length === 7 ? `${v}-01` : v}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

const regions = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => (/^[A-Z]{2}$/.test(code) ? (regions.of(code) ?? code) : "Unknown");

export const label = (v: string) => (v ? v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "—");

// --- Date ranges, in the agency's local days --------------------------------------------------------------------
export const PRESETS = ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Last 90 days", "This month", "Last month", "Custom"] as const;
export type Preset = (typeof PRESETS)[number];
export interface Range { preset: Preset; from: string; to: string }

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function presetRange(preset: Preset, custom?: { from: string; to: string }): Range {
  const today = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: TZ })}T00:00:00Z`);
  const back = (n: number) => iso(new Date(today.getTime() - n * 86_400_000));
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const of = (from: string, to = iso(today)) => ({ preset, from, to });
  switch (preset) {
    case "Today": return of(back(0));
    case "Yesterday": return of(back(1), back(1));
    case "Last 7 days": return of(back(6));
    case "Last 90 days": return of(back(89));
    case "This month": return of(iso(new Date(Date.UTC(y, m, 1))));
    case "Last month": return of(iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0))));
    case "Custom": return of(custom?.from ?? back(29), custom?.to ?? iso(today));
    default: return of(back(29));
  }
}
