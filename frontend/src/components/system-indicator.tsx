import { readSystemHealth } from "@/lib/system-status";

export function StatusPill({ label, tone = "neutral" }: { label: string; tone?: string }) {
  return <span className="system-pill" role="status" data-tone={tone}><span className="status-dot" />{label}</span>;
}

async function getSystemStatus() {
  const { state, health } = await readSystemHealth();
  if (state === "unavailable") return { label: "API indisponible", tone: "danger" };
  return health?.status === "ok" && state === "responding"
    ? { label: "API opérationnelle", tone: "success" }
    : { label: "API dégradée", tone: "caution" };
}

export async function SystemIndicator() {
  return <StatusPill {...await getSystemStatus()} />;
}
