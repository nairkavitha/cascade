import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ChevronDown, Star, MoreHorizontal, Share2, Link2, Target, Gauge, Layers, CheckSquare, Folder, Package, MessageSquare, Plus } from "lucide-react";
import { api } from "../api";
import { useUI } from "../store";
import { Avatar, AvatarStack, StatusPill, ProgressBar, TypeChip } from "../components/ui/primitives";
import { fmtValue, fmtPct, RAG_LABEL, RAG_COLOR, type Rag } from "../lib/status";

const ICON: Record<string, any> = { layers: Layers, target: Target, gauge: Gauge, check: CheckSquare, folder: Folder, package: Package };
function typeIcon(icon?: string | null) { const I = ICON[icon ?? ""] ?? Target; return I; }
const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";

function Row({ node, depth }: { node: any; depth: number }) {
  const [open, setOpen] = useState(depth < 2);
  const { openDetail } = useUI();
  const hasChildren = node.children?.length > 0;
  const Icon = typeIcon(node.icon);
  const isKpi = node.category === "measure";
  const isGrouping = node.category === "grouping";

  return (
    <div>
      <div className={`group flex items-center gap-2 pr-3 py-2 border-b border-slate-100 hover:bg-slate-50 cursor-pointer ${isGrouping ? "bg-slate-50/60" : ""}`}
        style={{ paddingLeft: 12 + depth * 22 }} onClick={() => openDetail(node.id)}>
        <button onClick={(e) => { e.stopPropagation(); setOpen(!open); }} className="w-5 h-5 flex items-center justify-center text-slate-400 shrink-0">
          {hasChildren ? (open ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span className="w-4" />}
        </button>
        <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ background: `${node.color}18`, color: node.color }}>
          <Icon size={14} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`truncate ${isGrouping ? "font-bold text-slate-800 text-[15px]" : "font-medium text-slate-700 text-sm"}`}>{node.title}</span>
            {node.cascaded && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 bg-indigo-50 rounded px-1.5 py-0.5 shrink-0">
                <Link2 size={11} /> {node.planName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <TypeChip label={node.typeName} color={node.color} />
            {node.contributesToElementId && <span className="text-[10px] text-slate-400">Align to Objective</span>}
            {!isGrouping && <span className="text-[11px] text-slate-400">{fmtDate(node.startDate)} – {fmtDate(node.targetDate)}</span>}
          </div>
        </div>
        {node.ownerName && <Avatar name={node.ownerName} size={24} />}
        <div className="w-28 flex justify-end">
          {node.rag && node.rag !== "to_do" && <StatusPill rag={node.rag as Rag} />}
          {node.rag === "to_do" && node.category === "work_item" && (
            <button className="text-[11px] text-indigo-500 font-medium flex items-center gap-0.5"><Plus size={12} /> Add tracking</button>
          )}
        </div>
        <div className="w-44 flex justify-end">
          {isKpi ? (
            <div className="text-right">
              <div className="text-sm font-semibold text-slate-800 tabular-nums">{fmtValue(node.actual, node.unit)} <span className="text-slate-400 font-normal">/ {fmtValue(node.target, node.unit)}</span></div>
              <div className="text-[11px] text-slate-500">{fmtPct(node.percent)}</div>
            </div>
          ) : (
            <ProgressBar percent={node.percent} rag={(node.rag as Rag) ?? "to_do"} width={110} />
          )}
        </div>
        <button className="w-6 h-6 flex items-center justify-center text-slate-300 opacity-0 group-hover:opacity-100"><MoreHorizontal size={16} /></button>
      </div>
      {open && hasChildren && node.children.map((c: any) => <Row key={c.id} node={c} depth={depth + 1} />)}
    </div>
  );
}

export default function PlanPage() {
  const { id } = useParams();
  const { data: plan } = useQuery({ queryKey: ["plan", id], queryFn: () => api.plan(id!) });
  const { data: tree } = useQuery({ queryKey: ["tree", id], queryFn: () => api.tree(id!) });
  const [tab, setTab] = useState<"planner" | "timeline">("planner");

  if (!plan) return <div className="text-slate-400">Loading…</div>;
  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg" style={{ background: plan.color }} />
            <h1 className="text-xl font-bold text-slate-900 truncate">{plan.name}</h1>
            <Star size={18} className="text-slate-300" />
            <span className="text-xs font-semibold rounded-md px-2 py-1" style={{ color: plan.color, background: `${plan.color}18` }}>{plan.type} plan</span>
          </div>
          {plan.parentPlan && <div className="text-xs text-slate-500 mt-1">Contributes to <Link to={`/plans/${plan.parentPlan.id}`} className="text-indigo-600 font-medium">{plan.parentPlan.name}</Link></div>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <AvatarStack names={[plan.owner.name, ...plan.collaborators.map((c: any) => c.name)]} />
          <button className="flex items-center gap-1.5 bg-slate-900 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Share2 size={15} /> Share</button>
          <button className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500"><MoreHorizontal size={17} /></button>
        </div>
      </div>

      {(plan.vision || plan.mission || plan.values) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          {[["Vision", plan.vision], ["Mission", plan.mission], ["Values", plan.values]].filter((x) => x[1]).map(([k, v]) => (
            <div key={k} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">{k}</div>
              <div className="text-sm text-slate-600 leading-relaxed">{v}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-6 border-b border-slate-200 mb-3">
        {(["planner", "timeline"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold capitalize border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t}</button>
        ))}
      </div>

      {tab === "planner" ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 text-xs text-slate-400">
            <span className="flex-1">Strategy element</span>
            <span className="w-28 text-right">Status</span>
            <span className="w-44 text-right">Progress</span>
            <span className="w-6" />
          </div>
          {tree && tree.length > 0 ? tree.map((n) => <Row key={n.id} node={n} depth={0} />)
            : <div className="p-10 text-center text-slate-400 text-sm">No strategy elements on this plan yet.</div>}
        </div>
      ) : (
        <GanttTimeline tree={tree ?? []} />
      )}
    </div>
  );
}


function flatten(tree: any[]): any[] {
  const out: any[] = [];
  const walk = (n: any, depth: number) => { out.push({ ...n, depth }); (n.children || []).forEach((c: any) => walk(c, depth + 1)); };
  tree.forEach((n) => walk(n, 0));
  return out;
}

function GanttTimeline({ tree }: { tree: any[] }) {
  const { openDetail } = useUI();
  const rows = flatten(tree).filter((r) => r.startDate && r.targetDate);
  if (!rows.length) return <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-sm">No dated elements to plot.</div>;
  const starts = rows.map((r) => new Date(r.startDate).getTime());
  const ends = rows.map((r) => new Date(r.targetDate).getTime());
  const min = Math.min(...starts), max = Math.max(...ends);
  const span = max - min || 1;
  const pos = (d: string) => ((new Date(d).getTime() - min) / span) * 100;
  // year ticks
  const y0 = new Date(min).getFullYear(), y1 = new Date(max).getFullYear();
  const years: number[] = [];
  for (let y = y0; y <= y1; y++) years.push(y);
  const yearPos = (y: number) => ((new Date(`${y}-01-01`).getTime() - min) / span) * 100;

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex border-b border-slate-100 text-[11px] text-slate-400">
        <div className="w-72 shrink-0 px-3 py-2">Element</div>
        <div className="relative flex-1 py-2">
          {years.map((y) => <span key={y} className="absolute -translate-x-1/2" style={{ left: `${Math.max(2, Math.min(98, yearPos(y)))}%` }}>{y}</span>)}
        </div>
      </div>
      {rows.map((r) => {
        const left = Math.max(0, pos(r.startDate)); const right = Math.min(100, pos(r.targetDate));
        const width = Math.max(1.5, right - left);
        const c = RAG_COLOR[(r.rag as Rag) ?? "to_do"];
        return (
          <div key={r.id} className="flex items-center border-b border-slate-50 hover:bg-slate-50 cursor-pointer" onClick={() => openDetail(r.id)}>
            <div className="w-72 shrink-0 px-3 py-2 truncate text-sm" style={{ paddingLeft: 12 + r.depth * 14 }}>
              <span className={r.category === "grouping" ? "font-bold text-slate-800" : "text-slate-600"}>{r.title}</span>
            </div>
            <div className="relative flex-1 h-8">
              <div className="absolute top-1/2 -translate-y-1/2 h-4 rounded-full flex items-center px-2" style={{ left: `${left}%`, width: `${width}%`, background: `${c}22`, border: `1px solid ${c}` }}>
                <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, r.percent ?? 0)}%`, background: c, minWidth: 2 }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}