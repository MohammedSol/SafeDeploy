"use client";

import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartSeries, dollars, formatMonth } from "@/lib/presentation";

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact" });

export function SalesChart({ points }: { points: ReturnType<typeof chartSeries> }) {
  const [recent, setRecent] = useState(false);
  const sales = points.filter((point) => point.revenue !== null);
  const cutoff = sales.at(-12)?.month;
  const visible = recent && cutoff ? points.filter((point) => point.month >= cutoff) : points;

  return (
    <div className="revenue-chart">
      {sales.length > 12 && <div role="group" aria-label="Période du graphique" className="chart-controls">
        <button type="button" aria-pressed={!recent} onClick={() => setRecent(false)}>Toutes périodes</button>
        <button type="button" aria-pressed={recent} onClick={() => setRecent(true)}>12 derniers mois</button>
      </div>}
      <div className="chart-canvas">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart accessibilityLayer data={visible} margin={{ top: 12, right: 16, bottom: 3, left: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="month" tickFormatter={formatMonth} minTickGap={32} tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false}/>
            <YAxis width={47} tickFormatter={(value: number) => compact.format(value)} tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false}/>
            <Tooltip labelFormatter={(value) => formatMonth(String(value))} formatter={(value) => dollars.format(Number(value))}
              contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--ink)" }}
              labelStyle={{ color: "var(--ink)" }}/>
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line dataKey="revenue" name="Ventes réelles" stroke="var(--primary)" strokeWidth={2.5} dot={visible.length < 3} activeDot={{ r: 5 }} isAnimationActive={false} />
            {visible.some((point) => point.forecast !== null) && (
              <Line dataKey="forecast" name="Prévision" stroke="var(--forecast)" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3 }} isAnimationActive={false} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
