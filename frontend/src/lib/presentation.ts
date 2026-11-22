import { ApiError } from "./api";
import type { PredictionResponse, SaleRecord } from "./api-types";

export const dollars = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD" });
export const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });

export function formatMonth(month: string) {
  return monthFormat.format(new Date(month));
}

export function apiMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Une erreur inattendue est survenue.";
}

export function sortPredictions(predictions: PredictionResponse[]) {
  return [...predictions].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  );
}

export function chartSeries(sales: SaleRecord[], prediction?: PredictionResponse) {
  const ordered = [...sales].sort((a, b) => a.month.localeCompare(b.month));
  const last = ordered.at(-1);
  const points = ordered.map(({ month, revenue }, index) => ({
    month,
    revenue,
    forecast: prediction && index === ordered.length - 1 && prediction.target_month > month ? revenue : null,
  }));
  if (prediction && (!last || prediction.target_month > last.month)) {
    return [...points, { month: prediction.target_month, revenue: null, forecast: prediction.predicted_revenue }];
  }
  return points;
}
