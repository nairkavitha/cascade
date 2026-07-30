import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings, Plus, Trash2, Check } from "lucide-react";
import { api } from "../api";
import { Avatar } from "../components/ui/primitives";

const TABS = ["Users", "Time horizons", "Custom fields", "Workspace settings", "Bulk tools", "Scheduled update"];
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function Admin() {
  const { data } = useQuery({ queryKey: ["admin"], queryFn: api.admin });
  const [tab, setTab] = useState("Users");
  if (!data) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center gap-2 mb-3"><Settings size={20} className="text-slate-400" /><h1>Administration</h1></div>
      <div className="flex items-center gap-5 border-b border-slate-200 mb-4 overflow-x-auto">
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>{t}</button>)}
      </div>

      {tab === "Users" && <Users data={data} />}
      {tab === "Time horizons" && <TimeHorizons data={data} />}
      {tab === "Custom fields" && <CustomFields data={data} />}
      {tab === "Workspace settings" && <WorkspaceSettings data={data} />}
      {(tab === "Bulk tools" || tab === "Scheduled update") && (
        <div className="card p-10 text-center text-slate-400 text-sm">{tab} — entry point scaffolded (blueprint §12.2).</div>
      )}
    </div>
  );
}

function Users({ data }: { data: any }) {
  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 text-sm font-bold text-slate-600">People &amp; permissions ({data.users.length})</div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-400 border-b border-slate-100"><th className="font-medium px-4 py-2">Name</th><th className="font-medium px-4 py-2">Title</th><th className="font-medium px-4 py-2">System role</th><th className="font-medium px-4 py-2">Teams</th></tr></thead>
          <tbody>
            {data.users.map((u: any) => (
              <tr key={u.id} className="border-b border-slate-50">
                <td className="px-4 py-2"><span className="inline-flex items-center gap-2"><Avatar name={u.name} size={24} /><span className="font-medium text-slate-700">{u.name}</span></span></td>
                <td className="px-4 py-2 text-slate-500">{u.title}</td>
                <td className="px-4 py-2"><span className="text-xs font-semibold bg-slate-100 text-slate-600 rounded px-2 py-0.5 capitalize">{u.systemRole}</span></td>
                <td className="px-4 py-2 text-slate-500">{u.teams.join(", ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 text-sm font-bold text-slate-600">Role holders ({data.roles.length}) — your AOP role layer</div>
        {data.roles.map((r: any) => (
          <div key={r.id} className="px-4 py-2.5 flex items-center justify-between border-b border-slate-50 text-sm">
            <div><div className="font-medium text-slate-700">{r.title}</div><div className="text-xs text-slate-400">{r.team}</div></div>
            <div className="text-slate-500">{r.holders.join(", ")}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TimeHorizons({ data }: { data: any }) {
  return (
    <div className="card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 text-sm font-bold text-slate-600">Strategy cycles / planning periods</div>
      {data.cycles.map((c: any) => (
        <div key={c.id} className="px-4 py-3 flex items-center justify-between border-b border-slate-50">
          <span className="font-medium text-slate-700">{c.name}</span>
          <span className="text-sm text-slate-500">{fmtDate(c.startDate)} – {fmtDate(c.endDate)}</span>
        </div>
      ))}
    </div>
  );
}

function CustomFields({ data }: { data: any }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState("text");
  const [applies, setApplies] = useState("element");
  const inval = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const create = useMutation({ mutationFn: () => api.createCustomField({ name, fieldType: type, appliesTo: applies }), onSuccess: () => { setName(""); inval(); } });
  const del = useMutation({ mutationFn: (id: string) => api.deleteCustomField(id), onSuccess: inval });
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Add custom attributes to elements to fit any framework (blueprint §12.2).</p>
      <div className="card overflow-hidden">
        {data.customFields.length ? data.customFields.map((f: any) => (
          <div key={f.id} className="group px-4 py-2.5 flex items-center justify-between border-b border-slate-50 text-sm">
            <div><span className="font-medium text-slate-700">{f.name}</span> <span className="text-xs text-slate-400">· {f.fieldType} · applies to {f.appliesTo}</span></div>
            <button onClick={() => del.mutate(f.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100"><Trash2 size={15} /></button>
          </div>
        )) : <div className="px-4 py-6 text-center text-slate-400 text-sm">No custom fields yet.</div>}
      </div>
      <div className="card p-4 flex items-end gap-2">
        <div className="flex-1"><label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Field name</label><input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-slate-200 rounded-lg h-9 px-3 text-sm" /></div>
        <div><label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Type</label><select value={type} onChange={(e) => setType(e.target.value)} className="border border-slate-200 rounded-lg h-9 px-2 text-sm">{["text", "number", "date", "select"].map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Applies to</label><select value={applies} onChange={(e) => setApplies(e.target.value)} className="border border-slate-200 rounded-lg h-9 px-2 text-sm">{["element", "plan"].map((t) => <option key={t}>{t}</option>)}</select></div>
        <button disabled={!name || create.isPending} onClick={() => create.mutate()} className="flex items-center gap-1 bg-indigo-600 text-white rounded-lg h-9 px-3 text-sm font-semibold disabled:opacity-50"><Plus size={15} /> Add</button>
      </div>
    </div>
  );
}

function WorkspaceSettings({ data }: { data: any }) {
  const qc = useQueryClient();
  const [name, setName] = useState(data.workspace.name);
  const [tz, setTz] = useState(data.workspace.timezone);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setName(data.workspace.name); setTz(data.workspace.timezone); }, [data]);
  const save = useMutation({ mutationFn: () => api.patchWorkspace({ name, timezone: tz }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); qc.invalidateQueries({ queryKey: ["workspace"] }); setSaved(true); setTimeout(() => setSaved(false), 2000); } });
  return (
    <div className="card p-5 max-w-lg space-y-4">
      <div><label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Workspace name</label><input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-slate-200 rounded-lg h-10 px-3 text-sm" /></div>
      <div><label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Timezone / locale</label>
        <select value={tz} onChange={(e) => setTz(e.target.value)} className="w-full border border-slate-200 rounded-lg h-10 px-3 text-sm">
          {["America/New_York", "America/Los_Angeles", "Europe/London", "Asia/Kolkata", "Asia/Singapore", "Australia/Sydney"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <button disabled={save.isPending} onClick={() => save.mutate()} className="flex items-center gap-1.5 bg-slate-900 text-white rounded-lg h-9 px-4 text-sm font-semibold">{saved ? <><Check size={15} /> Saved</> : "Save changes"}</button>
    </div>
  );
}
