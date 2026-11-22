import { Icon, type IconName } from "@/components/icons";
import { StatusPill } from "@/components/system-indicator";
import { readSystemHealth } from "@/lib/system-status";

export const metadata = { title: "État système" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { state, health } = await readSystemHealth();
  const api = state === "unavailable" ? ["Indisponible", "danger"] :
    state === "degraded" || health?.status !== "ok" ? ["Dégradée", "caution"] : ["Opérationnelle", "success"];
  const dependency = (value: string | undefined, ready: string, label: string) =>
    value === ready ? [label, "success"] : value === "unavailable" ? ["Indisponible", "danger"] : ["Indéterminé", "neutral"];
  const cards: { title: string; icon: IconName; detail: string; result: string[] }[] = [
    { title: "FastAPI", icon: "status", detail: "Réponse du point de contrôle /health.", result: api },
    { title: "PostgreSQL", icon: "wallet", detail: "Connexion à la base testée par FastAPI.", result: dependency(health?.database, "connected", "Connecté") },
    { title: "MLflow", icon: "models", detail: "Résolution de l’alias et chargement du modèle par FastAPI.", result: dependency(health?.model, "loaded", "Modèle chargé") },
  ];

  return <section className="workspace">
    <div className="page-heading"><div><h1>État système</h1><p>Disponibilité de l’API et résultats des contrôles de dépendances.</p></div></div>
    <div className="kpi-grid">
      {cards.map(({ title, icon, detail, result }) => <section className="panel service-card" key={title} aria-label={title}>
        <span className="metric-icon"><Icon name={icon}/></span>
        <h2>{title}</h2>
        <StatusPill label={result[0]} tone={result[1]} />
        <p className="muted">{detail}</p>
      </section>)}
    </div>
    {state === "unavailable" && <p className="state-box state-error" role="alert">FastAPI ne fournit aucun état exploitable. Le statut des dépendances reste indéterminé.</p>}
  </section>;
}
