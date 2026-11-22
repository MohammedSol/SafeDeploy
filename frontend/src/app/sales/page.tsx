import { SalesAnalytics } from "@/components/sales-analytics";
import { EmptyState, ErrorState } from "@/components/states";
import { serverApi } from "@/lib/api-server";
import { apiMessage } from "@/lib/presentation";

export const metadata = { title: "Analyse des ventes" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const result = await serverApi.getSales().then(({ data }) => ({ data }), (error: unknown) => ({ error }));
  return <section className="workspace">
    <div className="page-heading"><div><h1>Analyse des ventes</h1><p>Explorez le chiffre d’affaires mensuel par année.</p></div></div>
    {"error" in result ? <ErrorState message={`Ventes indisponibles. ${apiMessage(result.error)}`} />
      : result.data.length ? <SalesAnalytics sales={result.data} /> : <EmptyState message="Aucune vente enregistrée." />}
  </section>;
}
