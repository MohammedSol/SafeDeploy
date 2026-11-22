import Link from "next/link";
import { DashboardKpi } from "@/components/dashboard-kpi";
import { Icon } from "@/components/icons";
import { SalesChart } from "@/components/sales-chart";
import { EmptyState, ErrorState } from "@/components/states";
import { ApiError } from "@/lib/api";
import { serverApi } from "@/lib/api-server";
import { apiMessage, chartSeries, decimal, dollars, formatMonth, sortPredictions } from "@/lib/presentation";

export const metadata = { title: "Tableau de bord" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const [sales, summary, history] = await Promise.allSettled([
    serverApi.getSales(), serverApi.getSalesSummary(), serverApi.getPredictionHistory(),
  ]);
  const totals = summary.status === "fulfilled" ? summary.value : undefined;
  const emptySummary = summary.status === "rejected" && summary.reason instanceof ApiError
    && summary.reason.info.status === 404;
  const latest = history.status === "fulfilled" ? sortPredictions(history.value.data)[0] : undefined;
  const points = chartSeries(sales.status === "fulfilled" ? sales.value.data : [],
    latest && (!totals || latest.target_month > totals.last_month) ? latest : undefined);
  const actual = points.flatMap((point) => point.revenue === null ? [] : [point.revenue]);
  const months = points.filter((point) => point.revenue !== null);
  const variation = totals?.evolution_pct;
  const forecastLabel = latest ? dollars.format(latest.predicted_revenue) : history.status === "rejected" ? "Indisponible" : "Aucune";

  return (
    <section className="dashboard">
      <div className="page-heading dashboard-heading">
        <div>
          <h1>Tableau de bord</h1>
          <p>Suivez vos ventes et anticipez le chiffre d’affaires du mois suivant.</p>
        </div>
        <Link className="primary-action" href="/predict"><Icon name="spark" size={17}/> Nouvelle prévision</Link>
      </div>
      <dl className="kpi-grid">
        <DashboardKpi label="CA cumulé" value={totals ? dollars.format(totals.total_revenue) : "Indisponible"}
          detail={months.length ? `${months.length} mois de ventes` : undefined} icon="wallet" values={actual}
        />
        <DashboardKpi label="Dernier mois" value={totals ? dollars.format(totals.last_month_revenue) : "Indisponible"}
          detail={totals ? formatMonth(totals.last_month) : undefined} icon="calendar" values={actual.slice(-6)}
          trend={variation == null ? undefined : `${variation > 0 ? "+" : ""}${decimal.format(variation)} % sur un mois`}
        />
        <DashboardKpi label="Dernière prévision" value={forecastLabel} detail={latest ? formatMonth(latest.target_month) : undefined} icon="forecast" forecast />
      </dl>
      {summary.status === "rejected" && (emptySummary
        ? <EmptyState message="Aucun résumé disponible pour le moment." />
        : <ErrorState message={`Résumé indisponible. ${apiMessage(summary.reason)}`} />)}
      {history.status === "rejected" && <ErrorState message={`Prévision indisponible. ${apiMessage(history.reason)}`} />}
      <div className="dashboard-grid">
        <section className="panel dashboard-trend" aria-labelledby="sales-title">
          <div className="card-heading">
            <h2 id="sales-title">Évolution du chiffre d’affaires</h2>
            {months.length > 0 && <p>{formatMonth(months[0].month)} – {formatMonth(months[months.length - 1].month)} · USD</p>}
          </div>
          {sales.status === "rejected" && <ErrorState message={`Ventes indisponibles. ${apiMessage(sales.reason)}`} />}
          {points.length > 0 ? (
            <>
              <SalesChart points={points} />
              <details className="chart-details">
                <summary>Afficher les données du graphique</summary>
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Données du graphique">
                  <table className="data-table">
                    <thead><tr><th scope="col">Mois</th><th scope="col">Ventes</th><th scope="col">Prévision</th></tr></thead>
                    <tbody>{points.map((point) => (
                      <tr key={point.month}>
                        <th scope="row">{formatMonth(point.month)}</th>
                        <td>{point.revenue === null ? "—" : dollars.format(point.revenue)}</td>
                        <td>{point.forecast === null || point.revenue !== null ? "—" : dollars.format(point.forecast)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </details>
            </>
          ) : sales.status === "fulfilled" && <EmptyState message="Aucune vente ni prévision à afficher." />}
        </section>
        <section className="panel forecast-panel" aria-labelledby="forecast-heading">
          <div className="card-heading"><span className="metric-icon forecast-icon"><Icon name="spark"/></span>
            <h2 id="forecast-heading">Prévision enregistrée</h2>
          </div>
          {latest ? <>
            <p className="forecast-value">{dollars.format(latest.predicted_revenue)}</p>
            <dl className="forecast-meta">
              <div><dt>Mois cible</dt><dd>{formatMonth(latest.target_month)}</dd></div>
              <div><dt>Modèle utilisé</dt><dd>{latest.model_name}</dd></div>
              <div><dt>Version</dt><dd>{latest.model_version ?? "Indisponible"}</dd></div>
            </dl>
          </> : <p className="muted">{history.status === "rejected" ? "Historique indisponible." : "Aucune prévision enregistrée."}</p>}
          <Link className="text-action" href="/predict">Ouvrir les prévisions <Icon name="arrow" size={16}/></Link>
        </section>
      </div>
    </section>
  );
}
