import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Inbox, Plus, Send, X, Mail, MessageSquare, Bell, ChevronDown, ChevronRight } from "lucide-react";
import { api } from "../api";

const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
const CH = { in_app: { icon: Bell, label: "In-app" }, email: { icon: Mail, label: "Email" }, teams: { icon: MessageSquare, label: "Teams" } } as any;

export default function Requests() {
  const { data: reqs } = useQuery({ queryKey: ["requests"], queryFn: api.updateRequests });
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2"><Inbox size={20} className="text-slate-400" /><h1>Request updates</h1></div>
        <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Plus size={16} /> New request</button>
      </div>
      <p className="text-sm text-slate-500 mb-4">Any user who owns something in scope is notified to post an update. Delivery goes via in-app, email, and Microsoft Teams (email/Teams simulated in this build).</p>

      <div className="space-y-3">
        {reqs?.map((r) => {
          const byCh = (r.deliveries as any[]).reduce((a, d) => { a[d.channel] = (a[d.channel] || 0) + 1; return a; }, {} as any);
          const isOpen = expanded === r.id;
          return (
            <div key={r.id} className="card">
              <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => setExpanded(isOpen ? null : r.id)}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                    <span className="font-semibold text-slate-800">{r.title}</span>
                    <span className={`text-[10px] font-bold uppercase rounded px-1.5 py-0.5 ${r.status === "sent" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>{r.status}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1 ml-6">{r.owner} · due {fmtDate(r.dueDate)} · {r.scopeCount} items in scope · chase if stale &gt; {r.maxDaysSinceUpdate}d</div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  {Object.entries(byCh).map(([c, n]: any) => { const I = CH[c]?.icon ?? Bell; return <span key={c} className="inline-flex items-center gap-1"><I size={13} />{n as any}</span>; })}
                </div>
              </div>
              {isOpen && (
                <div className="border-t border-slate-100 px-4 py-3">
                  {r.description && <div className="text-sm text-slate-600 mb-3">{r.description}</div>}
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Delivery log</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {(r.deliveries as any[]).map((d, i) => { const I = CH[d.channel]?.icon ?? Bell; return (
                      <div key={i} className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-1.5">
                        <span className="inline-flex items-center gap-2 text-slate-600"><I size={14} className="text-slate-400" />{d.recipient}</span>
                        <span className={`text-xs font-semibold ${d.status === "delivered" ? "text-emerald-600" : "text-amber-500"}`}>{d.status}</span>
                      </div>); })}
                    {!r.deliveries.length && <div className="text-sm text-slate-400">Not sent yet.</div>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {reqs && !reqs.length && <div className="card p-10 text-center text-slate-400 text-sm">No update requests yet.</div>}
      </div>

      {open && <NewRequestModal onClose={() => setOpen(false)} />}
    </div>
  );
}

function NewRequestModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: plans } = useQuery({ queryKey: ["plans"], queryFn: api.plans });
  const { data: templates } = useQuery({ queryKey: ["update-templates"], queryFn: api.updateTemplates });
  const [title, setTitle] = useState("Quick update needed on your items");
  const [description, setDescription] = useState("");
  const [planId, setPlanId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [maxDays, setMaxDays] = useState("7");
  const [result, setResult] = useState<any>(null);

  const create = useMutation({
    mutationFn: (send: boolean) => api.createRequest({ title, description, planId, dueDate: dueDate || undefined, maxDaysSinceUpdate: Number(maxDays), templateId: templates?.[0]?.id, send }),
    onSuccess: (res) => { qc.invalidateQueries({ queryKey: ["requests"] }); qc.invalidateQueries({ queryKey: ["feed"] }); if (res.chased !== undefined) setResult(res); else onClose(); },
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 h-14 border-b border-slate-100">
          <div className="font-bold text-slate-900">Request updates</div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"><X size={18} /></button>
        </div>
        {result ? (
          <div className="p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3"><Send size={22} /></div>
            <div className="font-bold text-slate-900 mb-1">Request sent</div>
            <div className="text-sm text-slate-500">Notified {result.chased} owner{result.chased === 1 ? "" : "s"} with stale data via in-app, email and Teams (email/Teams simulated).</div>
            <button onClick={onClose} className="mt-4 bg-slate-900 text-white rounded-lg h-9 px-4 text-sm font-semibold">Done</button>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <L label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} className="inp" /></L>
            <L label="Description"><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="inp" placeholder="Rich-text body of the notification…" /></L>
            <L label="Scope — plan"><select value={planId} onChange={(e) => setPlanId(e.target.value)} className="inp"><option value="">Choose a plan…</option>{plans?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></L>
            <div className="grid grid-cols-2 gap-3">
              <L label="Due date"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="inp" /></L>
              <L label="Max days since last update"><input value={maxDays} onChange={(e) => setMaxDays(e.target.value)} className="inp" /></L>
            </div>
            <L label="Update template"><div className="text-sm text-slate-600 bg-slate-50 rounded-lg px-3 py-2">{templates?.[0]?.name ?? "Mandatory Monthly Update"}</div></L>
            <div className="flex justify-end gap-2 pt-1">
              <button disabled={!planId || create.isPending} onClick={() => create.mutate(false)} className="text-sm font-semibold text-slate-600 border border-slate-200 rounded-lg h-9 px-3 disabled:opacity-50">Save draft</button>
              <button disabled={!planId || create.isPending} onClick={() => create.mutate(true)} className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg h-9 px-3 text-sm font-semibold disabled:opacity-50"><Send size={15} /> Send request</button>
            </div>
          </div>
        )}
      </div>
      <style>{`.inp{width:100%;border:1px solid #e2e8f0;border-radius:9px;padding:0 12px;height:40px;font-size:14px}textarea.inp{height:auto;padding:8px 12px}`}</style>
    </div>
  );
}
function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="text-[11px] font-bold uppercase tracking-wide text-slate-400 block mb-1">{label}</label>{children}</div>;
}
