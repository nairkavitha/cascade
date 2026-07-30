import { cn } from "../../lib/utils";
import { RAG_LABEL, RAG_COLOR, RAG_BG, initials, avatarColor, type Rag, fmtPct } from "../../lib/status";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("bg-white rounded-xl border border-slate-200 shadow-sm", className)}>{children}</div>;
}

export function Avatar({ name, size = 28 }: { name?: string | null; size?: number }) {
  return (
    <div title={name ?? ""} style={{ width: size, height: size, background: avatarColor(name), fontSize: size * 0.38 }}
      className="rounded-full flex items-center justify-center text-white font-semibold shrink-0 ring-2 ring-white">
      {initials(name)}
    </div>
  );
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">{shown.map((n, i) => <Avatar key={i} name={n} size={26} />)}</div>
      {extra > 0 && <span className="ml-1 text-xs text-slate-500 font-medium">+{extra}</span>}
    </div>
  );
}

export function StatusPill({ rag, showLabel = true }: { rag: Rag; showLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ color: RAG_COLOR[rag], background: RAG_BG[rag] }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: RAG_COLOR[rag] }} />
      {showLabel && RAG_LABEL[rag]}
    </span>
  );
}

export function ProgressBar({ percent, rag, width = 120 }: { percent: number | null; rag: Rag; width?: number }) {
  const pct = percent ?? 0;
  return (
    <div className="flex items-center gap-2">
      <div className="rounded-full bg-slate-100 overflow-hidden" style={{ width, height: 7 }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, background: RAG_COLOR[rag] }} />
      </div>
      <span className="text-xs font-semibold text-slate-600 tabular-nums w-11 text-right">{fmtPct(percent)}</span>
    </div>
  );
}

export function TypeChip({ label, color }: { label: string; color?: string | null }) {
  const c = color ?? "#64748b";
  return (
    <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
      style={{ color: c, background: `${c}15` }}>{label}</span>
  );
}

export function Trend({ pct }: { pct?: number | null }) {
  if (pct === null || pct === undefined) return <Minus size={13} className="text-slate-400" />;
  if (pct > 0) return <span className="inline-flex items-center text-emerald-600 text-xs font-semibold"><ArrowUp size={12} />{Math.abs(pct)}%</span>;
  if (pct < 0) return <span className="inline-flex items-center text-rose-600 text-xs font-semibold"><ArrowDown size={12} />{Math.abs(pct)}%</span>;
  return <Minus size={13} className="text-slate-400" />;
}
