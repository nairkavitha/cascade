import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { useUI } from "../store";
import { Avatar, StatusPill, ProgressBar, TypeChip } from "../components/ui/primitives";
import { fmtPct, RAG_COLOR, type Rag } from "../lib/status";

const rel = (d: string) => {
  const days = Math.round((Date.now() - new Date(d).getTime()) / 86400000);
  if (days <= 0) return "today"; if (days === 1) return "yesterday"; if (days < 30) return `${days}d ago`;
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export default function Home() {
  const { data: ws } = useQuery({ queryKey: ["workspace"], queryFn: api.workspace });
  const [tab, setTab] = useState<"overview" | "mywork">("overview");
  const user = ws?.currentUser;

  return (
    <div>
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name} size={48} />
          <div><div className="text-lg font-bold text-slate-900">{user?.name}</div><div className="text-sm text-slate-500">{user?.title}</div></div>
        </div>
        <div className="text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-lg px-3 py-1.5">{ws?.workspace?.name}</div>
      </div>

      <div className="flex items-center gap-6 border-b border-slate-200 mb-4">
        {(["overview", "mywork"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t === "overview" ? "Overview" : "My work"}</button>
        ))}
      </div>

      {tab === "overview" ? <Overview /> : <MyWork />}
    </div>
  );
}

function Overview() {
  const { data } = useQuery({ queryKey: ["feed"], queryFn: api.feed });
  const { openDetail } = useUI();
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-3">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide">Recent updates</h2>
        {data?.updates?.map((u: any) => (
          <button key={u.id} onClick={() => openDetail(u.elementId)} className="w-full text-left bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0"><TypeChip label={u.typeName} /><span className="font-semibold text-slate-800 text-sm truncate">{u.title}</span></div>
              {u.rag && <StatusPill rag={u.rag as Rag} />}
            </div>
            <div className="text-xs text-slate-400 mt-1">{u.cycleName} · {u.planName}</div>
            <div className="mt-2 flex items-center justify-between">
              <ProgressBar percent={u.percent} rag={(u.rag as Rag) ?? "to_do"} width={300} />
              <span className="text-xs text-slate-400">{u.author} · {rel(u.postedAt)}</span>
            </div>
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide">Notifications</h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-50">
          {data?.notifications?.map((n: any) => (
            <div key={n.id} className="p-3 flex gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
              <div><div className="text-sm text-slate-600 leading-snug">{n.text}</div><div className="text-xs text-slate-400 mt-0.5">{rel(n.createdAt)}</div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MyWork() {
  const { data } = useQuery({ queryKey: ["mywork"], queryFn: api.myWork });
  const { openDetail } = useUI();
  if (!data) return <div className="text-slate-400">Loading…</div>;
  const groups: Record<string, any[]> = {};
  for (const r of data.rows) (groups[r.planName] ??= []).push(r);

  return (
    <div>
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
        <div className="text-xs text-slate-500 mb-2">Here you can find, search and filter all the active goals you own or collaborate on.</div>
        <div className="text-2xl font-black text-slate-900 mb-2">{data.summary.onTrackPct}% <span className="text-sm font-medium text-slate-400">on track or achieved</span></div>
        <div className="flex h-2.5 rounded-full overflow-hidden bg-slate-100 max-w-md">
          {data.rows.map((r: any, i: number) => <div key={i} className="flex-1" style={{ background: RAG_COLOR[(r.rag as Rag) ?? "to_do"] }} />)}
        </div>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {Object.entries(groups).map(([plan, rows]) => (
          <div key={plan}>
            <div className="px-4 py-2 bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wide border-b border-slate-100">{plan}</div>
            {rows.map((r) => (
              <button key={r.id} onClick={() => openDetail(r.id)} className="w-full text-left flex items-center gap-3 px-4 py-2.5 border-b border-slate-50 hover:bg-slate-50">
                <div className="flex-1 min-w-0"><div className="font-medium text-slate-700 text-sm truncate">{r.title}</div><TypeChip label={r.typeName} /></div>
                {r.rag !== "to_do" && <StatusPill rag={r.rag as Rag} />}
                <ProgressBar percent={r.percent} rag={(r.rag as Rag) ?? "to_do"} width={100} />
              </button>
            ))}
          </div>
        ))}
        {data.rows.length === 0 && <div className="p-8 text-center text-slate-400 text-sm">No active goals owned by you.</div>}
      </div>
    </div>
  );
}
