"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DashboardKpi } from "./dashboard-kpi";
import { EmptyState } from "./states";
import type { SaleRecord } from "@/lib/api-types";
import { dollars, formatMonth } from "@/lib/presentation";

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact" });

export function SalesAnalytics({ sales }: { sales: SaleRecord[] }) {
  const [year, setYear] = useState("");
  const years = [...new Set(sales.map(({ month }) => month.slice(0, 4)))].sort().reverse();
  const rows = sales.filter(({ month }) => !year || month.startsWith(year + "-")).sort((a, b) => a.month.localeCompare(b.month));
  const total = rows.reduce((sum, { revenue }) => sum + revenue, 0);
  const best = rows.reduce<SaleRecord | undefined>((top, row) => !top || row.revenue > top.revenue ? row : top, undefined);
  return <>
    <div className="filter-row">
      <label htmlFor="sales-year">Année</label>
      <select id="sales-year" value={year} onChange={(event) => setYear(event.target.value)}>
        <option value="">Toutes les années</option>
        {years.map((item) => <option key={item}>{item}</option>)}
      </select>
    </div>
    {best ? <>
    <dl className="kpi-grid">
      <DashboardKpi label="CA de la période" value={dollars.format(total)} detail={`${rows.length} mois`} icon="wallet" values={rows.map(({ revenue }) => revenue)} />
      <DashboardKpi label="Moyenne mensuelle" value={dollars.format(total / rows.length)} icon="sales" />
      <DashboardKpi label="Meilleur mois" value={dollars.format(best.revenue)} detail={formatMonth(best.month)} icon="calendar" />
    </dl>
    <section className="panel space-y-4" aria-labelledby="monthly-sales">
      <div className="card-heading"><h2 id="monthly-sales">Chiffre d’affaires mensuel</h2><p>{formatMonth(rows[0].month)} – {formatMonth(rows[rows.length - 1].month)} · USD</p></div>
      <div className="chart-canvas">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={rows} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4"/>
            <XAxis dataKey="month" tickFormatter={formatMonth} minTickGap={30} tick={{ fill: "var(--muted)", fontSize: 11 }} />
            <YAxis width={48} tickFormatter={(number: number) => compact.format(number)} tick={{ fill: "var(--muted)", fontSize: 11 }} />
            <Tooltip labelFormatter={(value) => formatMonth(String(value))} formatter={(value) => dollars.format(Number(value))}
              contentStyle={{ background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderRadius: 10 }} />
            <Bar dataKey="revenue" name="Ventes" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false}/>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="chart-details"><summary>Afficher les ventes de la période</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Ventes mensuelles">
          <table className="data-table"><thead><tr><th scope="col">Mois</th><th scope="col">Chiffre d’affaires</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.month}><th scope="row">{formatMonth(row.month)}</th><td>{dollars.format(row.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
    </> : <EmptyState message="Aucune vente pour cette période." />}
  </>;
}
