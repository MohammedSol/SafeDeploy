import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Status from "@/app/status/page";
import { SalesAnalytics } from "@/components/sales-analytics";
import { ApiError } from "@/lib/api";
import { externalHttpUrl, readPredictionMetrics } from "@/lib/monitoring";
import { serverApi } from "@/lib/api-server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/api-server", () => ({ serverApi: { getHealth: vi.fn() } }));
vi.mock("recharts", () => {
  const Container = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Leaf = () => null;
  return { ResponsiveContainer: Container, BarChart: Container, Bar: Leaf, CartesianGrid: Leaf, Tooltip: Leaf, XAxis: Leaf, YAxis: Leaf };
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("recalcule les KPI et le tableau lorsque l’année change", () => {
  render(<SalesAnalytics sales={[
    { month: "2024-01-01", revenue: 10 },
    { month: "2025-01-01", revenue: 28 },
    { month: "2025-02-01", revenue: 12 },
  ]} />);
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
  fireEvent.change(screen.getByLabelText("Année"), { target: { value: "2025" } });
  expect(screen.getByText("2 mois")).toBeTruthy();
  expect(screen.getByText(/40,00/)).toBeTruthy();
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
});

it("lit uniquement les métriques supportées et conserve la distinction entre zéro et NaN", () => {
  const raw = [
    "# TYPE safedeploy_predictions_total counter",
    'safedeploy_predictions_total{model_version="2"} 0',
    'safedeploy_predictions_total{model_version="1"} 3.0',
    'safedeploy_predictions_total{model_version="9"} +Inf',
    "safedeploy_last_prediction_value NaN",
  ].join("\n");
  expect(readPredictionMetrics(raw)).toEqual({ byVersion: [["1", 3], ["2", 0]], lastPrediction: null });
  expect(readPredictionMetrics("safedeploy_last_prediction_value 0").lastPrediction).toBe(0);
});

it("n’accepte pour Grafana qu’une URL HTTP(S) publique sans identifiants", () => {
  expect(externalHttpUrl("https://grafana.test/d/safedeploy")).toBe("https://grafana.test/d/safedeploy");
  expect(externalHttpUrl("https://user:pass@grafana.test")).toBeNull();
  expect(externalHttpUrl("javascript:alert(1)")).toBeNull();
});

it("préserve le détail du 503 et distingue une API injoignable", async () => {
  vi.mocked(serverApi.getHealth).mockRejectedValueOnce(new ApiError("http", "Dégradé", {
    status: 503, health: { status: "degraded", database: "unavailable", model: "loaded" },
  }));
  render(await Status());
  expect(within(screen.getByRole("region", { name: "PostgreSQL" })).getByText("Indisponible")).toBeTruthy();
  expect(within(screen.getByRole("region", { name: "MLflow" })).getByText("Modèle chargé")).toBeTruthy();
  cleanup();
  vi.mocked(serverApi.getHealth).mockRejectedValueOnce(new ApiError("network", "Injoignable"));
  render(await Status());
  expect(screen.getAllByText("Indéterminé")).toHaveLength(2);
});
