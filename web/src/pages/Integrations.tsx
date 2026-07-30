import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Check, Upload, ArrowRight, Database } from "lucide-react";
import { api } from "../api";
import { fmtValue } from "../lib/status";

export default function Integrations() {
  const qc = useQueryClient();
  const { data: ints } = useQuery({ queryKey: ["integrations"], queryFn: api.integrations });
  const connect = useMutation({ mutationFn: (id: string) => api.connectIntegration(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["integrations"] }) });
  const automate = ints?.filter((i) => i.category === "automate") ?? [];
  const custom = ints?.filter((i) => i.category === "custom") ?? [];

  const STAT: any = { connected: ["Connected", "#059669", "#ecfdf5"], available: ["Available", "#0ea5e9", "#eff6ff"], requested: ["Requested", "#f59e0b", "#fffbeb"] };
  const Card = ({ i }: { i: any }) => {
    const [lbl, c, bg] = STAT[i.status];
    return (
      <div className="card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 font-bold">{i.name[0]}</div>
          <div><div className="font-semibold text-slate-800 text-sm">{i.name}</div><span className="text-[10px] font-bold uppercase rounded px-1.5 py-0.5" style={{ color: c, background: bg }}>{lbl}</span></div>
        </div>
        {i.status === "connected"
          ? <button className="text-xs font-semibold text-slate-500 border border-slate-200 rounded-md px-2.5 h-8">Manage</button>
          : i.category === "custom"
            ? <button className="text-xs font-semibold text-slate-500 border border-slate-200 rounded-md px-2.5 h-8">Request</button>
            : <button onClick={() => connect.mutate(i.id)} className="text-xs font-semibold text-white bg-indigo-600 rounded-md px-2.5 h-8">Connect</button>}
      </div>
    );
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-1"><RefreshCw size={20} className="text-slate-400" /><h1>Integrations</h1></div>
      <p className="text-sm text-slate-500 mb-4">Connect external systems to auto-update metrics. Real third-party sync is simulated in this build — the generic ingest endpoint and CSV importer below are live and update your metrics.</p>

      <IngestPanel />

      <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide mt-6 mb-2">Automate your tracking</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{automate.map((i) => <Card key={i.id} i={i} />)}</div>

      <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide mt-6 mb-2">Custom integrations</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{custom.map((i) => <Card key={i.id} i={i} />)}</div>
    </div>
  );
}

function IngestPanel() {
  const qc = useQueryClient();
  const { data: metrics } = useQuery({ queryKey: ["metrics"], queryFn: api.metrics });
  const [metricId, setMetricId] = useState("");
  const [value, setValue] = useState("");
  const [csv, setCsv] = useState("2025-10-01,100\n2025-11-01,120\n2025-12-01,150");
  const [msg, setMsg] = useState<string | null>(null);
  const metric = metrics?.find((m) => m.id === metricId);

  const refresh = () => { qc.invalidateQueries({ queryKey: ["metrics"] }); qc.invalidateQueries({ queryKey: ["metric", metricId] }); qc.invalidateQueries({ queryKey: ["tree"] }); qc.invalidateQueries({ queryKey: ["element"] }); };
  const ingest = useMutation({ mutationFn: () => api.ingest({ metricId, value: Number(value) }), onSuccess: (r) => { setMsg(`Pushed. ${metric?.name} → ${fmtValue(r.currentValue, metric?.unit)} (${r.changePct ?? 0}% vs prior).`); setValue(""); refresh(); } });
  const importCsv = useMutation({ mutationFn: () => api.importCsv({ metricId, csv }), onSuccess: (r) => { setMsg(`Imported ${r.imported} rows into ${metric?.name}. Current value ${fmtValue(r.currentValue, metric?.unit)}.`); refresh(); } });

  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-3 text-slate-700 font-semibold text-sm"><Database size={16} className="text-indigo-500" /> Connected-metric ingest</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-400 block mb-1">Target metric</label>
          <select value={metricId} onChange={(e) => { setMetricId(e.target.value); setMsg(null); }} className="w-full border border-slate-200 rounded-lg h-10 px-3 text-sm">
            <option value="">Choose a metric…</option>
            {metrics?.map((m) => <option key={m.id} value={m.id}>{m.name} (now {fmtValue(m.currentValue, m.unit)})</option>)}
          </select>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-400 block mb-1 mt-3">Push a single actual</label>
          <div className="flex gap-2">
            <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="New value" className="flex-1 border border-slate-200 rounded-lg h-10 px-3 text-sm" />
            <button disabled={!metricId || !value || ingest.isPending} onClick={() => ingest.mutate()} className="flex items-center gap-1 bg-indigo-600 text-white rounded-lg h-10 px-3 text-sm font-semibold disabled:opacity-50"><ArrowRight size={15} /> Ingest</button>
          </div>
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-400 block mb-1">Import a series (CSV: date,value)</label>
          <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={4} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
          <button disabled={!metricId || importCsv.isPending} onClick={() => importCsv.mutate()} className="mt-2 flex items-center gap-1 bg-slate-900 text-white rounded-lg h-9 px-3 text-sm font-semibold disabled:opacity-50"><Upload size={15} /> Import CSV</button>
        </div>
      </div>
      {msg && <div className="mt-3 text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2 flex items-center gap-2"><Check size={15} /> {msg} Any KPI bound to this metric recomputes automatically.</div>}
    </div>
  );
}
