import { cleanup, fireEvent, render, screen, waitForElementToBeRemoved, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/app/page";
import Models from "@/app/models/page";
import Loading from "@/app/loading";
import { Predictions } from "@/components/predictions";
import { chartSeries } from "@/lib/presentation";
import { modelsFixture, predictionFixture, salesFixture, summaryFixture } from "./fixtures";

vi.mock("@/lib/api-server", async () => {
  const { createApiClient } = await import("@/lib/api");
  return { serverApi: createApiClient("http://fixture.invalid") };
});
vi.mock("@/lib/api", async (original) => {
  const api = await original<typeof import("@/lib/api")>();
  return { ...api, browserApi: api.createApiClient("http://fixture.invalid") };
});
vi.mock("@/components/sales-chart", () => ({
  SalesChart: () => <div aria-label="Graphique Recharts" />,
}));

const json = (data: unknown, status = 200) => Response.json(data, { status });

function mockRoutes(routes: Record<string, () => Response | Promise<Response>>) {
  const fetch = vi.fn(async (url: URL, init?: RequestInit) => {
    const route = routes[`${init?.method ?? "GET"} ${url.pathname}`];
    if (!route || url.hostname !== "fixture.invalid") throw new Error("Requête inattendue");
    return route();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Dashboard", () => {
  it("affiche les KPI et les points du graphique à partir des fixtures", async () => {
    mockRoutes({
      "GET /api/sales": () => json(salesFixture),
      "GET /api/sales/summary": () => json(summaryFixture),
      "GET /api/predictions/history": () => json({ data: [predictionFixture] }),
    });
    render(await Dashboard());
    expect(screen.getByText("CA cumulé")).toBeTruthy();
    expect(screen.getByLabelText("Graphique Recharts")).toBeTruthy();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
  });

  it("garde les ventes lors d’une panne d’historique et valide la réponse du résumé", async () => {
    mockRoutes({
      "GET /api/sales": () => json(salesFixture),
      "GET /api/sales/summary": () => json({}),
      "GET /api/predictions/history": () => json({ detail: "Indisponible" }, 503),
    });
    render(await Dashboard());
    expect(screen.getByLabelText("Graphique Recharts")).toBeTruthy();
    expect(screen.getAllByRole("alert").map((item) => item.textContent)).toEqual([
      expect.stringContaining("contrat"), expect.stringContaining("Prévision indisponible"),
    ]);
  });

  it("distingue l’absence de données d’une panne", async () => {
    mockRoutes({
      "GET /api/sales": () => json({ data: [] }),
      "GET /api/sales/summary": () => json({ detail: "Aucune vente disponible." }, 404),
      "GET /api/predictions/history": () => json({ data: [] }),
    });
    render(await Dashboard());
    expect(screen.getByText("Aucune vente ni prévision à afficher.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("raccorde une prévision future sans écraser une vente réelle", () => {
    expect(chartSeries(salesFixture.data, predictionFixture)).toEqual([
      { month: "2025-01-01", revenue: 1000, forecast: null },
      { month: "2025-02-01", revenue: 1200, forecast: 1200 },
      { month: "2025-03-01", revenue: null, forecast: 1350 },
    ]);
    expect(chartSeries(salesFixture.data, { ...predictionFixture, target_month: "2025-02-01" })).toHaveLength(2);
  });
});

describe("Prédiction", () => {
  it("affiche le chargement et ajoute la prévision à l’historique avant la réponse du GET", async () => {
    let finishHistory!: (value: Response) => void;
    const fetch = mockRoutes({
      "GET /api/predictions/history": () => new Promise((resolve) => { finishHistory = resolve; }),
      "POST /api/predictions": () => json(predictionFixture),
    });
    render(<Predictions />);
    expect(screen.getByText("Chargement de l’historique…")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Prédire le mois suivant" }));
    expect(await screen.findByText(/Prévision enregistrée pour/)).toBeTruthy();
    const historyLoaded = waitForElementToBeRemoved(() => screen.queryByText("Chargement de l’historique…"));
    finishHistory(json({ data: [predictionFixture] }));
    await historyLoaded;
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
    expect(fetch.mock.calls.find(([, init]) => init?.method === "POST")?.[1]?.body).toBeUndefined();
  });

  it("permet de réessayer l’historique et affiche un échec de génération sans nouvelle ligne", async () => {
    let attempts = 0;
    mockRoutes({
      "GET /api/predictions/history": () => ++attempts === 1 ? json({}, 503) : json({ data: [] }),
      "POST /api/predictions": () => json({ detail: "Trois mois de ventes sont nécessaires." }, 422),
    });
    render(<Predictions />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Aucune prévision enregistrée.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Prédire le mois suivant" }));
    expect(await screen.findByText(/Trois mois de ventes/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("Modèles", () => {
  it("affiche les trois modèles, la production et les métriques de test manquantes", async () => {
    mockRoutes({ "GET /api/models/compare": () => json(modelsFixture) });
    render(await Models());
    expect(screen.getByText("En production").closest("tr")?.textContent).toContain("Random Forest");
    expect(screen.getByText("Alias production · version 3")).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(5);
    expect(screen.getAllByLabelText("Indisponible")).toHaveLength(3);
  });

  it("signale une liste vide", async () => {
    mockRoutes({ "GET /api/models/compare": () => json({ ...modelsFixture, runs: [] }) });
    render(await Models());
    expect(screen.getByText("Aucun modèle évalué à comparer.")).toBeTruthy();
  });

  it("affiche une erreur réseau", async () => {
    mockRoutes({});
    render(await Models());
    expect(screen.getByRole("alert").textContent).toContain("Impossible de joindre l’API");
  });

  it("annonce le chargement des routes serveur", () => {
    render(<Loading />);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
