"use client";

import { geoNaturalEarth1, geoPath } from "d3-geo";
import countries from "i18n-iso-countries";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { countryName, day, num } from "@/lib/format";
import { Empty } from "./ui";

/** One series over time (never two scales on one chart). */
export function Trend<T extends { date: string }>({ data, field, name }: { data: T[]; field: keyof T & string; name: string }) {
  if (!data.some((d) => Number(d[field]) > 0)) return <Empty />;
  return (
    <div className="h-64">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#eceef1" vertical={false} />
          <XAxis dataKey="date" tickFormatter={day} tick={{ fontSize: 12, fill: "#5d636f" }} tickLine={false} axisLine={{ stroke: "#e3e6ea" }} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5d636f" }} tickLine={false} axisLine={false} />
          <Tooltip labelFormatter={(v) => day(String(v))} formatter={(v) => [num(Number(v)), name]} />
          <Area type="monotone" dataKey={field as never} stroke="#2a78d6" strokeWidth={2} fill="#2a78d6" fillOpacity={0.1} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranked horizontal bars with the value written beside each. */
export function Bars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!max) return <Empty />;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate">{r.label}</span>
            <span className="shrink-0 tabular-nums">{num(r.value)}{r.note && <span className="text-muted"> · {r.note}</span>}</span>
          </div>
          <div className="mt-1 h-2 rounded-r bg-data" style={{ width: `${(r.value / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

const topology = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const SHADES = ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#0d366b"];

/** Visitors per country: one hue, darker means more. Borders from the bundled Natural Earth data. */
export function WorldMap({ values }: { values: { country: string; visitors: number }[] }) {
  const [hover, setHover] = useState("");
  const shapes = useMemo(() => {
    const collection = feature(topology, topology.objects.countries);
    const path = geoPath(geoNaturalEarth1().fitSize([960, 500], { type: "Sphere" }));
    return collection.features.map((f, i) => ({ key: i, d: path(f) ?? "", code: f.id ? (countries.numericToAlpha2(String(f.id)) ?? "") : "", name: f.properties.name }));
  }, []);
  const byCode = new Map(values.filter((v) => v.country).map((v) => [v.country, v.visitors]));
  const max = Math.max(...byCode.values(), 0);
  const fill = (n: number | undefined) => (n ? SHADES[Math.min(SHADES.length - 1, Math.floor(Math.sqrt(n / max) * SHADES.length))] : "#eceef1");
  return (
    <figure>
      <svg viewBox="0 0 960 500" className="w-full" role="img" aria-label="World map of visitors by country. The same figures are in the table below." onMouseLeave={() => setHover("")}>
        {shapes.map((s) => {
          const n = byCode.get(s.code);
          const text = `${s.code ? countryName(s.code) : s.name}: ${num(n)} visitors`;
          return (
            <path key={s.key} d={s.d} fill={fill(n)} stroke="#fff" strokeWidth={0.6} onMouseEnter={() => setHover(text)}>
              <title>{text}</title>
            </path>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{hover || "Point at a country to see its count. Very small countries are listed in the table only."}</span>
        <span className="flex items-center gap-1">Fewer {SHADES.map((c) => <i key={c} className="h-3 w-5" style={{ background: c }} />)} More</span>
      </figcaption>
    </figure>
  );
}
