import { Predictions } from "@/components/predictions";
import { serverApi } from "@/lib/api-server";

export const metadata = { title: "Prévisions IA" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const comparison = await serverApi.compareModels().catch(() => null);
  const active = comparison?.runs.find((run) => run.is_production);
  return (
    <section className="workspace">
      <div className="page-heading"><div>
        <h1>Prévisions IA</h1>
        <p>Estimez le chiffre d’affaires du prochain mois disponible.</p>
      </div></div>
      <Predictions production={active && comparison?.production_version
        ? { algorithm: active.algorithm, version: comparison.production_version } : undefined} />
    </section>
  );
}
