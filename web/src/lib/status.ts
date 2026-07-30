export type Rag = "exceeded" | "on_track" | "at_risk" | "behind" | "to_do";

export const RAG_LABEL: Record<Rag, string> = {
  exceeded: "Exceeded", on_track: "On Track", at_risk: "At Risk", behind: "Behind", to_do: "To Do",
};
export const RAG_COLOR: Record<Rag, string> = {
  exceeded: "#059669", on_track: "#16a34a", at_risk: "#f59e0b", behind: "#dc2626", to_do: "#94a3b8",
};
export const RAG_BG: Record<Rag, string> = {
  exceeded: "#ecfdf5", on_track: "#f0fdf4", at_risk: "#fffbeb", behind: "#fef2f2", to_do: "#f1f5f9",
};

export function fmtValue(v: number | null | undefined, unit?: string | null): string {
  if (v === null || v === undefined) return "—";
  if (unit === "$") {
    if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
    if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
    return `$${v.toLocaleString()}`;
  }
  if (unit === "%") return `${v}%`;
  return v.toLocaleString();
}

export function fmtPct(v: number | null | undefined): string {
  return v === null || v === undefined ? "—" : `${v}%`;
}

export function initials(name?: string | null): string {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

const AVATAR_COLORS = ["#6366f1", "#0ea5e9", "#14b8a6", "#f59e0b", "#ec4899", "#8b5cf6", "#f97316", "#22c55e"];
export function avatarColor(name?: string | null): string {
  if (!name) return "#94a3b8";
  let h = 0;
  for (const c of name) h = c.charCodeAt(0) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}
