import { EmptyState, ErrorState } from "@/components/states";
import { ModelCharts } from "@/components/model-charts";
import { serverApi } from "@/lib/api-server";
import { apiMessage, decimal, dollars } from "@/lib/presentation";

export const metadata = { title: "Registre des modèles" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const result = await serverApi.compareModels().then(
    (data) => ({ data }),
    (error: unknown) => ({ error }),
  );

  return (
    <section className="workspace">
      <div className="page-heading"><div>
        <h1>Registre des modèles</h1>
        <p>Évaluations MLflow et version utilisée pour les prévisions.</p>
      </div></div>
      {"error" in result ? <ErrorState message={`Comparaison indisponible. ${apiMessage(result.error)}`} /> :
        result.data.runs.length === 0 ? <EmptyState message="Aucun modèle évalué à comparer." /> : (
          <>
          <ModelCharts runs={result.data.runs}/>
          <section className="panel space-y-4" aria-labelledby="metrics-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="metrics-heading">Résultats des évaluations</h2>
              <p className="muted">
                {result.data.production_version ? `Alias ${result.data.production_model} · version ${result.data.production_version}` : "Version active indisponible"}
              </p>
            </div>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Métriques des modèles">
              <table className="data-table whitespace-nowrap">
                <caption className="sr-only">MAE, RMSE et R² sur validation croisée et test final</caption>
                <colgroup /><colgroup span={3} /><colgroup span={3} />
                <thead>
                  <tr>
                    <th scope="col" rowSpan={2}>Algorithme</th>
                    <th scope="colgroup" colSpan={3}>Validation croisée</th>
                    <th scope="colgroup" colSpan={3}>Test final</th>
                  </tr>
                  <tr>{["MAE", "RMSE", "R²", "MAE", "RMSE", "R²"].map((label, i) => <th key={i} scope="col">{label}</th>)}</tr>
                </thead>
                <tbody>{result.data.runs.map((run) => (
                  <tr key={run.run_id} className={run.is_production ? "production-row" : undefined}>
                    <th scope="row">
                      {run.algorithm}
                      {run.is_production && <span className="production-badge">En production</span>}
                    </th>
                    {[run.mae_cv, run.rmse_cv, run.r2_cv, run.mae_test, run.rmse_test, run.r2_test].map((value, i) => (
                      <td key={i}>{value === null ? <span aria-label="Indisponible">—</span> : (i % 3 === 2 ? decimal : dollars).format(value)}</td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          </>
        )}
    </section>
  );
}
