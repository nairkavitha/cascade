import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X, RefreshCw, Database, Calculator, PencilLine, GitBranch } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { api } from "../api";
import { Trend, StatusPill, ProgressBar } from "../components/ui/primitives";
import { fmtValue, fmtPct, type Rag } from "../lib/status";

const SRC_ICON: Record<string, any> = { connected: Database, calculated: Calculator, manual: PencilLine };
const SRC_COLOR: Record<string, string> = { connected: "#0ea5e9", calculated: "#8b5cf6", manual: "#f59e0b" };

export default function Metrics() {
  const { data: metrics } = useQuery({ queryKey: ["metrics"], queryFn: api.metrics });
  const [sel, setSel] = useState<string | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-slate-900">Metrics</h1>
          <span className="text-xs bg-slate-200 text-slate-600 rounded-full px-2 py-0.5 font-semibold">{metrics?.length ?? 0}</span>
        </div>
        <button className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Plus size={16} /> Add new metric</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics?.map((m) => {
          const Icon = SRC_ICON[m.sourceType]; const c = SRC_COLOR[m.sourceType];
          return (
            <button key={m.id} onClick={() => setSel(m.id)} className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:shadow-md transition">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide rounded px-1.5 py-0.5" style={{ color: c, background: `${c}15` }}><Icon size={11} /> {m.sourceType}</span>
                <span className="text-[11px] text-slate-400">{m.measureCount} measure{m.measureCount === 1 ? "" : "s"}</span>
              </div>
              <div className="font-semibold text-slate-800 text-sm mb-1">{m.name}</div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-slate-900 tabular-nums">{fmtValue(m.currentValue, m.unit)}</span>
                <Trend pct={m.changePct} />
              </div>
            </button>
          );
        })}
      </div>

      {sel && <MetricDetail id={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

function MetricDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: m } = useQuery({ queryKey: ["metric", id], queryFn: () => api.metric(id) });
  const { data: measures } = useQuery({ queryKey: ["metric-measures", id], queryFn: () => api.metricMeasures(id) });
  const { data: tree } = useQuery({ queryKey: ["metric-tree", id], queryFn: () => api.metricTree(id) });
  const qc = useQueryClient();
  const recalc = useMutation({ mutationFn: () => api.recalcMetric(id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["metric", id] }); qc.invalidateQueries({ queryKey: ["metrics"] }); } });
  const [tab, setTab] = useState<"details" | "measures" | "tree">("details");
  const chart = (m?.values ?? []).map((v: any) => ({ x: new Date(v.period).toLocaleDateString("en-US", { month: "short" }), v: v.value }));

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/20 z-40" onClick={onClose} />
      <aside className="fixed right-0 top-0 h-full w-full max-w-[560px] bg-white z-50 shadow-2xl overflow-y-auto scrollbar-thin">
        {!m ? <div className="p-8 text-slate-400">Loading…</div> : (
          <>
            <div className="flex items-center justify-between px-5 h-14 border-b border-slate-100">
              <span className="text-xs text-slate-500 font-medium">Metric</span>
              <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"><X size={18} /></button>
            </div>
            <div className="px-5 pt-4">
              <h2 className="text-lg font-bold text-slate-900">{m.name}</h2>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-2xl font-black text-slate-900 tabular-nums">{fmtValue(m.currentValue, m.unit)}</span>
                <Trend pct={m.changePct} />
                {m.sourceType === "connected" && <button className="ml-auto flex items-center gap-1 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-2 py-1"><RefreshCw size={12} /> Sync now</button>}
                {m.sourceType === "calculated" && <button onClick={() => recalc.mutate()} disabled={recalc.isPending} className="ml-auto flex items-center gap-1 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-2 py-1"><RefreshCw size={12} /> Recalculate</button>}
              </div>
              {chart.length > 1 && (
                <div className="h-44 mt-4 -ml-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chart}>
                      <XAxis dataKey="x" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <YAxis hide domain={["auto", "auto"]} />
                      <Tooltip formatter={(v: any) => fmtValue(v, m.unit)} />
                      <Line type="monotone" dataKey="v" stroke="#0ea5e9" strokeWidth={2.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            <div className="flex items-center gap-4 px-5 border-b border-slate-200 mt-4">
              {(["details", "measures", ...(m.sourceType === "calculated" ? ["tree"] : [])] as const).map((t) => (
                <button key={t} onClick={() => setTab(t as any)} className={`pb-2 text-sm font-semibold capitalize border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t === "tree" ? "Metric tree" : t}</button>
              ))}
            </div>
            <div className="px-5 py-4">
              {tab === "details" ? (
                <div className="space-y-3 text-sm">
                  {[["Type", m.sourceType], ["Total is", m.aggregation], ["Trend", m.trendDirection === "higher_better" ? "Higher is better" : "Lower is better"], ["Group data", m.groupCadence], ["Unit", m.unit || "—"], ...(m.formula ? [["Formula", m.formula]] : [])].map(([k, v]: any) => (
                    <div key={k} className="flex justify-between border-b border-slate-50 pb-2"><span className="text-slate-400">{k}</span><span className="font-medium text-slate-700 capitalize">{v}</span></div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs text-slate-400 mb-1">Measures currently using this metric across plans</div>
                  {measures?.length ? measures.map((x: any) => (
                    <div key={x.elementId} className="border border-slate-200 rounded-lg p-3">
                      <div className="flex items-center justify-between"><span className="font-medium text-slate-700 text-sm">{x.title}</span><StatusPill rag={x.rag as Rag} /></div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{x.planName}{x.objective ? ` → ${x.objective}` : ""} · {x.owner}</div>
                      <div className="mt-2"><ProgressBar percent={x.percent} rag={x.rag as Rag} width={480} /></div>
                    </div>
                  )) : <div className="text-slate-400 text-sm">No measures use this metric yet.</div>}
                </div>
              )}
              {tab === "tree" && tree && (
                <div>
                  <div className="text-xs text-slate-400 mb-2">This calculated metric is derived from:</div>
                  {m.formula && <div className="text-xs font-mono bg-slate-50 rounded-lg px-3 py-2 mb-3 text-slate-600">{m.formula}</div>}
                  <div className="flex items-center gap-2 mb-3"><GitBranch size={15} className="text-violet-500" /><span className="font-semibold text-sm text-slate-800">{tree.name}</span><span className="text-sm text-slate-500">= {fmtValue(tree.currentValue, tree.unit)}</span></div>
                  <div className="space-y-1.5 ml-4 border-l-2 border-slate-100 pl-4">
                    {tree.children.map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2">
                        <span className="text-slate-600">{c.name}</span><span className="font-semibold text-slate-800">{fmtValue(c.currentValue, c.unit)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
