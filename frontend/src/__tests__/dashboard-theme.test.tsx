import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation";
import { SalesChart } from "@/components/sales-chart";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("recharts", () => {
  const Container = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Leaf = () => null;
  return {
    ResponsiveContainer: Container,
    LineChart: ({ data }: { data: unknown[] }) => <output aria-label="Points du graphique">{data.length}</output>,
    CartesianGrid: Leaf, Legend: Leaf, Line: Leaf, Tooltip: Leaf, XAxis: Leaf, YAxis: Leaf,
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.removeItem("safedeploy-theme");
  delete document.documentElement.dataset.theme;
});

it("bascule le thème depuis la préférence système et enregistre le choix", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  render(<AppShell systemIndicator={null}>Contenu</AppShell>);
  expect(screen.getByRole("link", { name: "Tableau de bord" }).getAttribute("aria-current")).toBe("page");
  fireEvent.click(screen.getByRole("button", { name: "Changer le thème" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  fireEvent.click(screen.getByRole("button", { name: "Changer le thème" }));
  expect(localStorage.getItem("safedeploy-theme")).toBe("dark");
});

it("filtre les ventes sur les douze derniers mois et conserve la prévision", () => {
  const points = Array.from({ length: 24 }, (_, index) => ({
    month: new Date(Date.UTC(2023, index, 1)).toISOString().slice(0, 10),
    revenue: 100 + index,
    forecast: null as number | null,
  }));
  const data = [...points, { month: "2025-01-01", revenue: null, forecast: 200 }];
  render(<SalesChart points={data} />);
  expect(screen.getByLabelText("Points du graphique").textContent).toBe("25");
  fireEvent.click(screen.getByRole("button", { name: "12 derniers mois" }));
  expect(screen.getByRole("button", { name: "12 derniers mois" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByLabelText("Points du graphique").textContent).toBe("13");
  fireEvent.click(screen.getByRole("button", { name: "Toutes périodes" }));
  expect(screen.getByLabelText("Points du graphique").textContent).toBe("25");
});
