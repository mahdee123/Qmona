"use client";

import { Bars, WorldMap } from "@/components/charts";
import { rangeQuery, useRange } from "@/components/shell";
import { Card, Load, Table, Title } from "@/components/ui";
import { useApi } from "@/lib/api";
import { countryName, num, percent } from "@/lib/format";

interface Locations {
  countries: { country: string; visitors: number; visits: number; percentage: number }[];
  cities: { country: string; region: string; city: string; visitors: number }[];
}

export default function LocationsPage() {
  const state = useApi<Locations>(`/manage/analytics/locations?${rangeQuery(useRange())}`);
  return (
    <>
      <Title note="Approximate location from the visitor's internet address, not GPS. VPNs and mobile networks can place people elsewhere.">Locations</Title>
      <Load state={state}>
        {(data) => (
          <>
            <Card title="Geographic distribution"><WorldMap values={data.countries} /></Card>
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Most active countries"><Bars rows={data.countries.slice(0, 8).map((c) => ({ label: countryName(c.country), value: c.visitors, note: percent(c.percentage) }))} /></Card>
              <Card title="Visitors by country">
                <Table rows={data.countries} keyOf={(r) => r.country} columns={[
                  { label: "Country", cell: (r) => countryName(r.country), sort: (r) => countryName(r.country) },
                  { label: "Visitors", right: true, cell: (r) => num(r.visitors), sort: (r) => r.visitors },
                  { label: "Visits", right: true, cell: (r) => num(r.visits), sort: (r) => r.visits },
                  { label: "Share", right: true, cell: (r) => percent(r.percentage), sort: (r) => r.percentage },
                ]} />
              </Card>
            </div>
            <Card title="Visitors by city or region">
              <Table rows={data.cities} keyOf={(r) => `${r.country}-${r.region}-${r.city}`} empty="No city data for this period." columns={[
                { label: "City", cell: (r) => r.city || "—", sort: (r) => r.city },
                { label: "Region", cell: (r) => r.region || "—", sort: (r) => r.region },
                { label: "Country", cell: (r) => countryName(r.country), sort: (r) => countryName(r.country) },
                { label: "Visitors", right: true, cell: (r) => num(r.visitors), sort: (r) => r.visitors },
              ]} />
            </Card>
          </>
        )}
      </Load>
    </>
  );
}
