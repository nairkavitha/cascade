import { useQuery } from "@tanstack/react-query";
import { Sparkles, Plus, HardDrive, Cloud, FileText, Globe, MoreHorizontal } from "lucide-react";
import { api } from "../api";

const KIND: any = {
  gdrive: { icon: HardDrive, label: "Google Drive" },
  onedrive: { icon: Cloud, label: "Microsoft OneDrive" },
  uploaded_doc: { icon: FileText, label: "Uploaded document" },
  website: { icon: Globe, label: "Website" },
};
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function Tapestry() {
  const { data: sources } = useQuery({ queryKey: ["ai-sources"], queryFn: api.aiSources });
  return (
    <div>
      <div className="flex items-center gap-2 mb-1"><Sparkles size={20} className="text-violet-500" /><h1>Tapestry AI</h1></div>
      <p className="text-sm text-slate-500 mb-4 max-w-2xl">Manage where Tapestry AI draws information from. Connect cloud storage to sync meeting transcripts, or add documents and websites for extra context on your objective updates. <span className="text-violet-500 font-semibold">Context is wired; generation is stubbed until an API key is configured.</span></p>

      <div className="card overflow-hidden mb-4">
        <div className="px-4 py-2.5 border-b border-slate-100 text-xs text-slate-400 flex"><span className="flex-1">Connection</span><span className="w-40">Connected</span><span className="w-8" /></div>
        {sources?.map((s: any) => { const K = KIND[s.kind]; const Icon = K?.icon ?? FileText; return (
          <div key={s.id} className="px-4 py-3 flex items-center border-b border-slate-50">
            <div className="flex-1 flex items-center gap-3"><div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500"><Icon size={16} /></div>
              <div><div className="text-sm font-medium text-slate-700">{s.ref}</div><div className="text-xs text-slate-400">{K?.label ?? s.kind}</div></div></div>
            <div className="w-40 text-sm text-slate-500">{fmtDate(s.connectedAt)}</div>
            <button className="w-8 h-8 flex items-center justify-center text-slate-300"><MoreHorizontal size={16} /></button>
          </div>
        ); })}
      </div>
      <button className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 border border-indigo-200 rounded-lg px-3 h-9"><Plus size={15} /> Add new connection</button>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
        {[["Pre-drafted progress updates", "AI proposes update bullets from real activity — see the Post-update modal."],
          ["AI report overviews with lenses", "Summary / Wins & challenges / Key risks / Custom — see any Report."],
          ["Intelligence signals", "Surfaces risks & opportunities across the org — see Insights → Intelligence."],
          ["Explains the “why”", "Ties documents & meetings to the numbers (planned)."]].map(([t, d]) => (
          <div key={t} className="card p-4"><div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><Sparkles size={14} className="text-violet-500" />{t}</div><div className="text-sm text-slate-500 mt-1">{d}</div></div>
        ))}
      </div>
    </div>
  );
}
