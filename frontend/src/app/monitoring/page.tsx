import { Icon } from "@/components/icons";
import { EmptyState, ErrorState } from "@/components/states";
import { serverApi } from "@/lib/api-server";
import { externalHttpUrl, readPredictionMetrics } from "@/lib/monitoring";
import { apiMessage, decimal, dollars } from "@/lib/presentation";

export const metadata = { title: "Monitoring" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const result = await serverApi.getMetrics().then(readPredictionMetrics, (error: unknown) => ({ error }));
  const grafana = externalHttpUrl(process.env.GRAFANA_URL);

  return <section className="workspace">
    <div className="page-heading">
      <div><h1>Monitoring</h1><p>Instantané du processus FastAPI, issu de /metrics.</p></div>
      {grafana && <a className="primary-action" href={grafana} target="_blank" rel="noreferrer">
        Ouvrir Grafana <Icon name="arrow" size={16}/>
      </a>}
    </div>
    {!grafana && <EmptyState message="Lien Grafana indisponible. Vérifiez la configuration de GRAFANA_URL."/>}
    {"error" in result ? <ErrorState message={`Métriques indisponibles. ${apiMessage(result.error)}`} /> :
      <div className="detail-grid">
        <section className="panel space-y-4" aria-labelledby="counter-title">
          <h2 id="counter-title">Prévisions par version</h2>
          <p className="muted">Compteurs depuis le démarrage du processus.</p>
          {result.byVersion.length ? <table className="data-table">
            <thead><tr><th scope="col">Version</th><th scope="col">Prévisions</th></tr></thead>
            <tbody>{result.byVersion.map(([version, count]) => <tr key={version}><th scope="row">{version}</th><td>{decimal.format(count)}</td></tr>)}</tbody>
          </table> : <EmptyState message="Aucun compteur par version exposé." />}
        </section>
        <section className="panel forecast-panel" aria-labelledby="gauge-title">
          <h2 id="gauge-title">Dernière valeur du processus</h2>
          {result.lastPrediction === null ? <EmptyState message="Aucune valeur disponible dans cet instantané." />
            : <p className="forecast-value">{dollars.format(result.lastPrediction)}</p>}
          <p className="muted">Cette mesure est réinitialisée au redémarrage. L’historique persistant se trouve dans Prévisions IA.</p>
        </section>
      </div>}
  </section>;
}
