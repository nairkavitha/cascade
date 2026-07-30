import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Plus, Users } from "lucide-react";
import { api } from "../api";
import { AvatarStack, Avatar } from "../components/ui/primitives";

export default function Plans() {
  const { data: plans } = useQuery({ queryKey: ["plans"], queryFn: api.plans });
  if (!plans) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-slate-900">Plans and teams</h1>
        <button className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Plus size={16} /> New plan</button>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-3 mb-5 scrollbar-thin">
        {plans.map((p) => (
          <Link key={p.id} to={`/plans/${p.id}`} className="min-w-[230px] bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition shrink-0">
            <div className="w-8 h-2 rounded-full mb-3" style={{ background: p.color }} />
            <div className="font-semibold text-slate-800 text-sm leading-tight mb-1">{p.name}</div>
            <div className="text-[11px] font-semibold uppercase tracking-wide mb-3" style={{ color: p.color }}>{p.type} plan</div>
            <div className="flex items-center gap-2"><Avatar name={p.ownerName} size={22} /><span className="text-xs text-slate-500 truncate">{p.ownerName}</span></div>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium px-4 py-2.5">Plan</th>
              <th className="font-medium px-4 py-2.5">Team</th>
              <th className="font-medium px-4 py-2.5">Parent plan</th>
              <th className="font-medium px-4 py-2.5 text-center">Focus areas</th>
              <th className="font-medium px-4 py-2.5 text-center">Objectives</th>
              <th className="font-medium px-4 py-2.5">Contributors</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <Link to={`/plans/${p.id}`} className="flex items-center gap-2 font-medium text-slate-700 hover:text-indigo-600">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />{p.name}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-slate-500"><span className="inline-flex items-center gap-1"><Users size={13} />{p.teamName ?? "—"}</span></td>
                <td className="px-4 py-2.5 text-slate-500">{p.parentPlan ? <Link to={`/plans/${p.parentPlan.id}`} className="text-indigo-600">{p.parentPlan.name}</Link> : "—"}</td>
                <td className="px-4 py-2.5 text-center text-slate-600">{p.focusAreas}</td>
                <td className="px-4 py-2.5 text-center text-slate-600">{p.objectives}</td>
                <td className="px-4 py-2.5">{p.contributors.length ? <AvatarStack names={p.contributors.map((c: any) => c.name)} /> : <span className="text-slate-400">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
