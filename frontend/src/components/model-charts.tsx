"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ModelRunMetrics } from "@/lib/api-types";
import { dollars } from "@/lib/presentation";

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact" });

export function ModelCharts({ runs }: { runs: ModelRunMetrics[] }) {
  return <div className="detail-grid">
    {(["MAE", "RMSE"] as const).map((metric) => {
      const data = runs.map((run) => ({
        algorithm: run.algorithm,
        validation: metric === "MAE" ? run.mae_cv : run.rmse_cv,
        test: metric === "MAE" ? run.mae_test : run.rmse_test,
      }));
      return <section className="panel space-y-3" key={metric} aria-label={`Comparaison ${metric}`}>
        <div className="card-heading"><h2>{metric} par algorithme</h2><p>Erreur en USD · plus bas est meilleur</p></div>
        <div className="chart-canvas model-chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={data} layout="vertical" accessibilityLayer barGap={4}>
              <CartesianGrid horizontal={false} stroke="var(--chart-grid)" strokeDasharray="3 4"/>
              <XAxis type="number" tickFormatter={(value: number) => compact.format(value)} tick={{ fill: "var(--muted)", fontSize: 10 }} />
              <YAxis type="category" dataKey="algorithm" width={105} interval={0} tick={{ fill: "var(--muted)", fontSize: 10 }} />
              <Tooltip formatter={(value) => dollars.format(Number(value))}
                contentStyle={{ background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderRadius: 10 }} />
              <Legend wrapperStyle={{ fontSize: 11 }}/>
              <Bar dataKey="validation" name="Validation croisée" fill="var(--primary)" maxBarSize={17} isAnimationActive={false} />
              <Bar dataKey="test" name="Test final" fill="var(--forecast)" maxBarSize={17} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>;
    })}
  </div>;
}
