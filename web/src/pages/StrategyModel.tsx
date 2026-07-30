import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import ReactFlow, { Background, Controls, MarkerType } from "reactflow";
import "reactflow/dist/style.css";
import { api } from "../api";

const CAT_LABEL: Record<string, string> = { container: "Container", grouping: "Grouping", objective: "Objective", measure: "Measure / KPI", work_item: "Work item" };

export default function StrategyModel() {
  const { data: types } = useQuery({ queryKey: ["element-types"], queryFn: api.elementTypes });
  const { data: model } = useQuery({ queryKey: ["strategy-model"], queryFn: api.strategyModel });

  const { nodes, edges } = useMemo(() => {
    if (!model) return { nodes: [], edges: [] };
    const order = ["focus_area", "corporate_objective", "corporate_kpi", "regional_objective", "regional_kpi", "action", "project", "department_objective", "deliverable"];
    const idx = (k: string) => { const i = order.indexOf(k); return i < 0 ? 99 : i; };
    const rowAt: Record<number, number> = {};
    const col: Record<string, number> = { grouping: 0, objective: 1, measure: 2, work_item: 3, container: 0 };
    const nodes = (model.nodes as any[]).sort((a, b) => idx(a.key) - idx(b.key)).map((n) => {
      const c = col[n.category] ?? 0; const row = rowAt[c] ?? 0; rowAt[c] = row + 1;
      return { id: n.key, position: { x: c * 250, y: row * 110 },
        data: { label: (<div className="text-left"><div className="text-sm font-semibold text-slate-800">{n.name}</div><div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{n.description}</div></div>) },
        style: { width: 200, borderRadius: 10, border: `2px solid ${n.color}`, background: "#fff", padding: 9 } };
    });
    const edges = (model.edges as any[]).map((e, i) => ({ id: `e${i}`, source: e.from, target: e.to, markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: "#cbd5e1", strokeWidth: 2 } }));
    return { nodes, edges };
  }, [model]);

  return (
    <div>
      <h1 className="text-xl font-bold text-slate-900 mb-1">Strategy model</h1>
      <p className="text-sm text-slate-500 mb-4">The element-type system and the allowed parent → child edges the Planner enforces (Admin, blueprint §12.1).</p>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-3 h-fit">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Strategy elements</div>
          {types?.map((t: any) => (
            <div key={t.id} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
              <span className="flex items-center gap-2 text-sm text-slate-700"><span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color }} />{t.name}</span>
              <span className="text-xs bg-slate-100 text-slate-500 rounded-full px-2 py-0.5 font-semibold">{t.count}</span>
            </div>
          ))}
        </div>
        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 h-[70vh]">
          <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
            <Background color="#e2e8f0" gap={20} /><Controls />
          </ReactFlow>
        </div>
      </div>
    </div>
  );
}
