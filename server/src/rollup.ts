// Rollup, RAG & percent-complete logic (Blueprint §18).
// Bands are configurable and tuned to observed demo values
// (objective 89% => On Track, regional objective 74% => At Risk).

export type Rag = "exceeded" | "on_track" | "at_risk" | "behind" | "to_do";

export const RAG_BANDS = {
  exceeded: 100, // >= 100
  on_track: 80,  // >= 80
  at_risk: 60,   // >= 60
  // else behind; no data => to_do
};

export function ragFromPercent(pct: number | null | undefined): Rag {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return "to_do";
  if (pct >= RAG_BANDS.exceeded) return "exceeded";
  if (pct >= RAG_BANDS.on_track) return "on_track";
  if (pct >= RAG_BANDS.at_risk) return "at_risk";
  return "behind";
}

// KPI percent-complete = actual / target * 100 (higher_better).
// lower_better inverts so beating (a lower) target scores > 100%.
export function kpiPercent(
  actual: number | null | undefined,
  target: number | null | undefined,
  trend: string = "higher_better"
): number | null {
  if (actual === null || actual === undefined || target === null || target === undefined) return null;
  if (target === 0) return null;
  if (trend === "lower_better") {
    if (actual === 0) return null;
    return (target / actual) * 100;
  }
  return (actual / target) * 100;
}

// Parent percent = weighted average of children percents (equal weight default).
export function weightedAverage(
  items: { percent: number | null; weight?: number }[]
): number | null {
  const scored = items.filter((i) => i.percent !== null) as { percent: number; weight?: number }[];
  if (scored.length === 0) return null;
  let num = 0;
  let den = 0;
  for (const i of scored) {
    const w = i.weight ?? 1;
    num += i.percent * w;
    den += w;
  }
  return den === 0 ? null : num / den;
}

export function round(n: number | null, dp = 1): number | null {
  if (n === null || n === undefined) return null;
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}
