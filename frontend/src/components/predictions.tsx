"use client";

import { useEffect, useRef, useState } from "react";
import { browserApi } from "@/lib/api";
import type { PredictionResponse } from "@/lib/api-types";
import { apiMessage, dollars, formatMonth, sortPredictions } from "@/lib/presentation";
import { EmptyState, ErrorState, LoadingState } from "./states";
import { Icon } from "./icons";

export function Predictions({ production }: { production?: { algorithm: string; version: string } }) {
  const [rows, setRows] = useState<PredictionResponse[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [historyError, setHistoryError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [last, setLast] = useState<PredictionResponse>();
  const [predictionError, setPredictionError] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    browserApi.getPredictionHistory().then(({ data }) => {
      if (!active) return;
      setRows((current) => {
        const byId = new Map([...current, ...data].map((row) => [row.id, row]));
        return sortPredictions([...byId.values()]);
      });
      setHistoryState("ready");
    }, (error: unknown) => {
      if (!active) return;
      setHistoryError(apiMessage(error));
      setHistoryState("error");
    });
    return () => { active = false; };
  }, [attempt]);

  async function predict() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setPredictionError("");
    try {
      const prediction = await browserApi.createPrediction();
      setLast(prediction);
      setRows((current) => sortPredictions([prediction, ...current.filter((row) => row.id !== prediction.id)]));
    } catch (error) {
      setPredictionError(`${apiMessage(error)} Vérifiez l’historique avant de relancer.`);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  const result = last ?? rows[0];
  const algorithm = result && production && result.model_version === production.version ? production.algorithm : undefined;

  return (
    <>
      <div className="detail-grid">
        <section className="panel service-card" aria-labelledby="generate-heading">
          <span className="metric-icon"><Icon name="spark"/></span>
          <h2 id="generate-heading">Générer une prévision</h2>
          <p className="muted">FastAPI utilise les dernières ventes mensuelles et le modèle actif.</p>
          <button type="button" className="primary-action" disabled={pending} onClick={predict}>
            {pending ? "Prévision en cours…" : "Prédire le mois suivant"}
          </button>
          {predictionError && <ErrorState message={predictionError} />}
        </section>
        <section className="panel forecast-panel result-panel" aria-labelledby="result-heading">
          <h2 id="result-heading">Dernière prévision enregistrée</h2>
          <div role="status">
            {result
              ? <p><span className="sr-only">Prévision enregistrée pour </span>{formatMonth(result.target_month)}</p>
              : <p className="muted">{historyState === "loading" ? "Chargement…" : historyState === "error" ? "Historique indisponible." : "Aucun résultat disponible."}</p>}
            {result && <p className="forecast-value">{dollars.format(result.predicted_revenue)}</p>}
          </div>
          {result && <dl className="forecast-meta">
            <div><dt>Algorithme</dt><dd>{algorithm ?? "Indisponible pour cette version"}</dd></div>
            <div><dt>Modèle</dt><dd>{result.model_name}</dd></div>
            <div><dt>Version</dt><dd>{result.model_version ?? "Indisponible"}</dd></div>
          </dl>}
        </section>
      </div>
      <section className="panel space-y-4" aria-labelledby="history-heading">
        <h2 id="history-heading">Historique des prévisions</h2>
        {historyState === "loading" && <LoadingState message="Chargement de l’historique…" />}
        {historyState === "error" && (
          <ErrorState message={`Historique indisponible. ${historyError}`} onRetry={() => {
            setHistoryState("loading");
            setAttempt((current) => current + 1);
          }} />
        )}
        {historyState === "ready" && !rows.length && <EmptyState message="Aucune prévision enregistrée." />}
        {rows.length > 0 && (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau de l’historique">
            <table className="data-table whitespace-nowrap">
              <thead><tr>
                <th scope="col">Mois cible</th><th scope="col">Montant prévu</th><th scope="col">Modèle</th><th scope="col">Création</th>
              </tr></thead>
              <tbody>{rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{formatMonth(row.target_month)}</th>
                  <td>{dollars.format(row.predicted_revenue)}</td>
                  <td>{row.model_name}{row.model_version ? ` · v${row.model_version}` : ""}</td>
                  <td><time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</time></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
