export function readPredictionMetrics(text: string) {
  const byVersion = new Map<string, number>();
  let lastPrediction: number | null = null;

  for (const line of text.split(/\r?\n/)) {
    const counter = /^safedeploy_predictions_total\{model_version="([^"\\]*)"\}\s+(\S+)(?:\s|$)/.exec(line);
    if (counter) {
      const count = Number(counter[2]);
      if (Number.isFinite(count) && count >= 0) byVersion.set(counter[1], count);
    }
    const gauge = /^safedeploy_last_prediction_value\s+(\S+)(?:\s|$)/.exec(line);
    if (gauge) {
      const value = Number(gauge[1]);
      if (Number.isFinite(value) && value >= 0) lastPrediction = value;
    }
  }

  return { byVersion: [...byVersion].sort(([a], [b]) => a.localeCompare(b)), lastPrediction };
}

export function externalHttpUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "http://localhost:3001");
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password) return url.href;
  } catch { /* Ignore malformed public links. */ }
  return null;
}
