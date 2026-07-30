import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { FileStack, Plus, Star, Share2, ArrowLeft, Sparkles, ThumbsUp, ThumbsDown, RefreshCw, X, ChevronUp, ChevronDown, Trash2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts";
import { api } from "../api";
import { useUI } from "../store";
import { StatusPill, ProgressBar } from "../components/ui/primitives";
import { fmtValue, fmtPct, RAG_COLOR, RAG_LABEL, type Rag } from "../lib/status";

const TEMPLATES = [
  { key: "scratch", name: "Start from scratch", desc: "A fully custom report." },
  { key: "exec_quarterly", name: "Executive Quarterly Review", desc: "Exec brief of key KPIs & outcomes.", tag: "Meeting" },
  { key: "leaders_dashboard", name: "Leaders Dashboard", desc: "Department multi-team summary.", tag: "Deep-dive" },
  { key: "focus_deep_dive", name: "Focus area Deep Dive", desc: "Progress toward one focus area.", tag: "Deep-dive" },
];

export default function Reports() {
  const { id } = useParams();
  if (id) return <ReportView id={id} />;
  return <ReportList />;
}

function ReportList() {
  const { data: reports } = useQuery({ queryKey: ["reports"], queryFn: api.reports });
  const [tab, setTab] = useState("All");
  const [creating, setCreating] = useState(false);
  const nav = useNavigate();
  const tabs = ["All", "My favorites", "My reports", "Shared with me"];
  const filtered = (reports ?? []).filter((r) =>
    tab === "All" ? true : tab === "My favorites" ? r.favorite : tab === "Shared with me" ? r.access === "shared" : true);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2"><FileStack size={20} className="text-slate-400" /><h1>Reports</h1></div>
        <button onClick={() => setCreating(true)} className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Plus size={16} /> New report</button>
      </div>
      <div className="flex items-center gap-6 border-b border-slate-200 mb-4 mt-3">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t}</button>)}
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-400 border-b border-slate-100"><th className="font-medium px-4 py-2.5">Title</th><th className="font-medium px-4 py-2.5">Template</th><th className="font-medium px-4 py-2.5">Access</th><th className="font-medium px-4 py-2.5">Owner</th></tr></thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50 cursor-pointer" onClick={() => nav(`/reports/${r.id}`)}>
                <td className="px-4 py-2.5 font-medium text-slate-700"><span className="inline-flex items-center gap-2">{r.favorite && <Star size={14} className="text-amber-400 fill-amber-400" />}{r.name}</span></td>
                <td className="px-4 py-2.5 text-slate-500 capitalize">{r.template.replace(/_/g, " ")}</td>
                <td className="px-4 py-2.5"><span className={`text-xs font-semibold rounded px-2 py-0.5 ${r.access === "shared" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>{r.access}</span></td>
                <td className="px-4 py-2.5 text-slate-500">{r.owner}</td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-400">No reports here.</td></tr>}
          </tbody>
        </table>
      </div>
      {creating && <CreateModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [sel, setSel] = useState("exec_quarterly");
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () => api.createReport({ name: name || TEMPLATES.find((t) => t.key === sel)!.name, template: sel }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["reports"] }); onClose(); nav(`/reports/${r.id}`); },
  });
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 h-14 border-b border-slate-100"><div className="font-bold text-slate-900">Create a report</div><button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"><X size={18} /></button></div>
        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 mb-4">
            {TEMPLATES.map((t) => (
              <button key={t.key} onClick={() => setSel(t.key)} className={`text-left border rounded-xl p-4 ${sel === t.key ? "border-indigo-500 ring-2 ring-indigo-100" : "border-slate-200"}`}>
                <div className="flex items-center justify-between"><span className="font-semibold text-slate-800 text-sm">{t.name}</span>{t.tag && <span className="text-[10px] font-bold uppercase text-slate-400">{t.tag}</span>}</div>
                <div className="text-xs text-slate-500 mt-1">{t.desc}</div>
              </button>
            ))}
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Report name (optional)" className="w-full border border-slate-200 rounded-lg h-10 px-3 text-sm mb-4" />
          <div className="flex justify-end"><button disabled={create.isPending} onClick={() => create.mutate()} className="bg-indigo-600 text-white rounded-lg h-9 px-4 text-sm font-semibold">Create report</button></div>
        </div>
      </div>
    </div>
  );
}

const LENSES = [{ k: "summary", l: "Summary" }, { k: "wins_challenges", l: "Wins and challenges" }, { k: "risks", l: "Highlight key risks" }, { k: "custom", l: "Custom analysis" }];

function ReportView({ id }: { id: string }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { openDetail } = useUI();
  const { data: r } = useQuery({ queryKey: ["report", id], queryFn: () => api.report(id) });
  const [editing, setEditing] = useState(false);
  const [lens, setLens] = useState("summary");
  const [prompt, setPrompt] = useState("");
  const gen = useMutation({ mutationFn: () => api.generateOverview(id, { lens, prompt }), onSuccess: () => qc.invalidateQueries({ queryKey: ["report", id] }) });
  const patch = useMutation({ mutationFn: (blocks: any[]) => api.patchReport(id, { blocks }), onSuccess: () => qc.invalidateQueries({ queryKey: ["report", id] }) });

  if (!r) return <div className="text-slate-400">Loading…</div>;
  const pie = r.byRag.map((x: any) => ({ name: RAG_LABEL[x.rag as Rag], value: x.count, rag: x.rag }));

  const move = (i: number, d: number) => { const b = [...r.blocks]; const j = i + d; if (j < 0 || j >= b.length) return; [b[i], b[j]] = [b[j], b[i]]; patch.mutate(b); };
  const del = (i: number) => { const b = r.blocks.filter((_: any, k: number) => k !== i); patch.mutate(b); };

  const renderBlock = (blk: any, i: number) => {
    const wrap = (content: React.ReactNode) => (
      <div key={i} className="card p-5 mb-4 relative">
        {editing && (
          <div className="absolute top-3 right-3 flex gap-1">
            <button onClick={() => move(i, -1)} className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center text-slate-400"><ChevronUp size={14} /></button>
            <button onClick={() => move(i, 1)} className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center text-slate-400"><ChevronDown size={14} /></button>
            <button onClick={() => del(i)} className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center text-rose-400"><Trash2 size={13} /></button>
          </div>
        )}
        {content}
      </div>
    );
    if (blk.type === "summary_strip") return wrap(
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[["Plans", r.summary.plans], ["Objectives", r.summary.objectives], ["On track or achieved", r.summary.onTrackPct + "%"], ["Progress", r.summary.progressPct + "%"]].map(([k, v]) => (
          <div key={k as string}><div className="text-2xl font-black text-slate-900">{v}</div><div className="text-xs text-slate-500">{k}</div></div>
        ))}
      </div>
    );
    if (blk.type === "ai_overview") return wrap(
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-700"><Sparkles size={16} className="text-violet-500" /> {blk.title}</div>
          <div className="flex items-center gap-2">
            <select value={lens} onChange={(e) => setLens(e.target.value)} className="text-xs border border-slate-200 rounded-md h-7 px-2">{LENSES.map((l) => <option key={l.k} value={l.k}>{l.l}</option>)}</select>
            <button onClick={() => gen.mutate()} disabled={gen.isPending} className="flex items-center gap-1 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-2 h-7"><RefreshCw size={12} /> Regenerate</button>
          </div>
        </div>
        {lens === "custom" && <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Custom analysis prompt…" className="w-full border border-slate-200 rounded-md h-8 px-2 text-sm mb-2" />}
        <p className="text-sm text-slate-600 leading-relaxed">{r.aiOverview ?? "Click Regenerate to produce an AI overview."}</p>
        <div className="flex items-center gap-3 mt-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 bg-violet-50 text-violet-600 rounded px-1.5 py-0.5 font-semibold"><Sparkles size={11} /> Tapestry AI (stub)</span>
          {r.aiGeneratedAt && <span>Generated {new Date(r.aiGeneratedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>}
          <ThumbsUp size={14} className="cursor-pointer hover:text-slate-600" /><ThumbsDown size={14} className="cursor-pointer hover:text-slate-600" />
        </div>
      </div>
    );
    if (blk.type === "health_pie") return wrap(
      <div>
        <div className="text-sm font-bold text-slate-700 mb-2">{blk.title}</div>
        <div className="h-56"><ResponsiveContainer width="100%" height="100%">
          <PieChart><Pie data={pie} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2}>
            {pie.map((e: any, k: number) => <Cell key={k} fill={RAG_COLOR[e.rag as Rag]} />)}</Pie><Legend /></PieChart>
        </ResponsiveContainer></div>
      </div>
    );
    if (blk.type === "key_elements") return wrap(
      <div>
        <div className="text-sm font-bold text-slate-700 mb-2">{blk.title}</div>
        <div className="divide-y divide-slate-50">
          {r.keyElements.map((e: any) => (
            <button key={e.id} onClick={() => openDetail(e.id)} className="w-full text-left flex items-center gap-3 py-2 hover:bg-slate-50 rounded-lg px-2">
              <div className="flex-1 min-w-0"><div className="text-sm font-medium text-slate-700 truncate">{e.title}</div><div className="text-xs text-slate-400">{e.planName}</div></div>
              {e.actual != null && <div className="text-sm font-semibold text-slate-700">{fmtValue(e.actual, e.unit)} / {fmtValue(e.target, e.unit)}</div>}
              {e.rag && <StatusPill rag={e.rag as Rag} />}
              <ProgressBar percent={e.percent} rag={(e.rag as Rag) ?? "to_do"} width={90} />
            </button>
          ))}
        </div>
      </div>
    );
    return null;
  };

  return (
    <div>
      <button onClick={() => nav("/reports")} className="flex items-center gap-1 text-sm text-slate-500 mb-3"><ArrowLeft size={15} /> Reports</button>
      <div className="flex items-start justify-between mb-1">
        <div>
          <div className="text-xs text-slate-400">{r.workspaceName}</div>
          <h1>{r.name}</h1>
          {r.vision && <div className="text-sm text-slate-500 mt-1 max-w-2xl">{r.vision}</div>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setEditing(!editing)} className={`rounded-lg h-9 px-3 text-sm font-semibold ${editing ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-600"}`}>{editing ? "Done" : "Edit report"}</button>
          <button className="flex items-center gap-1.5 border border-slate-200 text-slate-600 rounded-lg h-9 px-3 text-sm font-semibold"><Share2 size={15} /> Share</button>
        </div>
      </div>
      <div className="mt-4">{r.blocks.map((b: any, i: number) => renderBlock(b, i))}</div>
      {editing && <AddBlock report={r} onAdd={(t) => patch.mutate([...r.blocks, t])} />}
    </div>
  );
}

function AddBlock({ report, onAdd }: { report: any; onAdd: (b: any) => void }) {
  const OPTS = [
    { type: "summary_strip", title: "At a glance" }, { type: "ai_overview", title: "Overview" },
    { type: "health_pie", title: "Overall health" }, { type: "key_elements", title: "Key measures & outcomes" },
  ];
  return (
    <div className="card p-4 border-dashed">
      <div className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Chart library — add a block</div>
      <div className="flex flex-wrap gap-2">
        {OPTS.map((o) => <button key={o.type} onClick={() => onAdd(o)} className="flex items-center gap-1 text-sm font-semibold text-indigo-600 border border-indigo-200 rounded-lg px-3 h-8"><Plus size={14} /> {o.title}</button>)}
      </div>
    </div>
  );
}
