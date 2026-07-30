import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import ReactFlow, { Background, Controls, MarkerType } from "reactflow";
import "reactflow/dist/style.css";
import { AlertTriangle, TrendingUp, Sparkles, Activity } from "lucide-react";
import { api } from "../api";
import { useUI } from "../store";

export default function Insights() {
  const [tab, setTab] = useState<"alignment" | "intelligence">("intelligence");
  return (
    <div>
      <h1 className="mb-1">Insights</h1>
      <div className="flex items-center gap-6 border-b border-slate-200 mb-4 mt-2">
        {(["intelligence", "alignment"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold capitalize border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t}</button>
        ))}
      </div>
      {tab === "intelligence" ? <Intelligence /> : <AlignmentMap />}
    </div>
  );
}

function Intelligence() {
  const { data } = useQuery({ queryKey: ["intelligence"], queryFn: api.intelligence });
  const { openDetail } = useUI();
  const SEV: any = { high: ["#dc2626", "#fef2f2"], medium: ["#f59e0b", "#fffbeb"], low: ["#0ea5e9", "#eff6ff"] };
  const TYPE: any = { risk: AlertTriangle, opportunity: TrendingUp };
  return (
    <div>
      <div className="flex items-center gap-2 bg-violet-50 text-violet-700 rounded-xl px-4 py-3 mb-4 text-sm">
        <Sparkles size={16} /> Tapestry blends metrics and context to surface the critical signals that require attention. <span className="text-violet-400 font-semibold">(heuristic stub — real AI in a later phase)</span>
      </div>
      <div className="space-y-2">
        {data?.signals?.map((s: any, i: number) => {
          const [c, bg] = SEV[s.severity]; const Icon = TYPE[s.type] ?? Activity;
          return (
            <button key={i} onClick={() => openDetail(s.elementId)} className="w-full text-left card p-4 flex items-start gap-3 hover:shadow-md transition">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: bg, color: c }}><Icon size={16} /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><span className="font-semibold text-slate-800 text-sm">{s.title}</span>
                  <span className="text-[10px] font-bold uppercase rounded px-1.5 py-0.5" style={{ color: c, background: bg }}>{s.severity}</span></div>
                <div className="text-sm text-slate-500 mt-0.5">{s.detail}</div>
              </div>
            </button>
          );
        })}
        {data && !data.signals.length && <div className="card p-10 text-center text-slate-400 text-sm">No signals — everything is on track.</div>}
      </div>
    </div>
  );
}

function AlignmentMap() {
  const { data: plans } = useQuery({ queryKey: ["alignment"], queryFn: api.alignmentData });
  const nav = useNavigate();
  const { nodes, edges } = useMemo(() => {
    if (!plans) return { nodes: [], edges: [] };
    const byId = new Map(plans.map((p: any) => [p.id, p]));
    const depth = (p: any): number => (p.parentPlan ? depth(byId.get(p.parentPlan.id)) + 1 : 0);
    const rowAt: Record<number, number> = {};
    const nodes = plans.map((p: any) => {
      const d = depth(p); const row = rowAt[d] ?? 0; rowAt[d] = row + 1;
      return {
        id: p.id, position: { x: d * 290, y: row * 108 },
        data: { label: (
          <div className="text-left">
            <div className="text-[11px] font-semibold uppercase" style={{ color: p.color }}>{p.type}</div>
            <div className="text-sm font-semibold text-slate-800 leading-tight">{p.name}</div>
            <div className="flex items-center gap-2 mt-1 text-[11px]">
              <span className="font-bold text-slate-700">{p.alignmentScore}/10</span>
              <span className="text-slate-400">{p.objectives} obj</span>
              {p.riskCount > 0 && <span className="text-rose-500 font-semibold">⚠ {p.riskCount}</span>}
            </div>
          </div>) },
        style: { width: 230, borderRadius: 12, border: `2px solid ${p.color}`, background: "#fff", padding: 10 },
      };
    });
    const edges = plans.filter((p: any) => p.parentPlan).map((p: any) => ({
      id: `${p.parentPlan.id}-${p.id}`, source: p.parentPlan.id, target: p.id,
      markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: "#cbd5e1", strokeWidth: 2 },
    }));
    return { nodes, edges };
  }, [plans]);

  return (
    <div>
      <p className="text-sm text-slate-500 mb-3">Parent → child cascade with alignment score, objective and risk counts per plan.</p>
      <div className="card h-[68vh]">
        <ReactFlow nodes={nodes} edges={edges} fitView onNodeClick={(_, n) => nav(`/plans/${n.id}`)} proOptions={{ hideAttribution: true }}>
          <Background color="#e2e8f0" gap={20} /><Controls />
        </ReactFlow>
      </div>
    </div>
  );
}
