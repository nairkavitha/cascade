import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { X, MessageSquare, Link2, Plus, Trash2, Send, Sparkles } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Tooltip } from "recharts";
import { api } from "../api";
import { useUI } from "../store";
import { Avatar, StatusPill, ProgressBar } from "./ui/primitives";
import { fmtValue, fmtPct, RAG_COLOR, type Rag } from "../lib/status";

const TABS = ["Details", "Updates", "Success criteria", "Risks", "Relationships", "Activity"];
const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

export default function DetailPanel() {
  const { detailId, closeDetail } = useUI();
  const [tab, setTab] = useState("Details");
  const [posting, setPosting] = useState(false);
  const { data: el } = useQuery({ queryKey: ["element", detailId], queryFn: () => api.element(detailId!), enabled: !!detailId });
  if (!detailId) return null;

  const isKpi = el?.category === "measure";
  const chartData = (el?.history ?? []).map((h: any) => ({ x: new Date(h.period).toLocaleDateString("en-US", { month: "short" }), v: h.value }));

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/20 z-40" onClick={closeDetail} />
      <aside className="fixed right-0 top-0 h-full w-full max-w-[560px] bg-white z-50 shadow-2xl flex flex-col scrollbar-thin overflow-y-auto">
        {!el ? <div className="p-8 text-slate-400">Loading…</div> : (
          <>
            <div className="flex items-center justify-between px-5 h-14 border-b border-slate-100 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="bg-slate-100 rounded px-2 py-0.5">{el.planName}</span>
                <span>/</span><span className="font-medium text-slate-700">{el.typeName}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setPosting(true)} className="text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md px-2.5 py-1.5">Post update</button>
                <button onClick={closeDetail} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"><X size={18} /></button>
              </div>
            </div>

            <div className="px-5 pt-4">
              <h2 className="text-lg font-bold text-slate-900">{el.title}</h2>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                <span>{el.cycleName}</span>{el.targetDate && <span>· due {fmtDate(el.targetDate)}</span>}
              </div>
              <div className="flex items-center gap-4 mt-4">
                <div className="text-3xl font-black text-slate-900">{fmtPct(el.percent)}<span className="text-base font-medium text-slate-400"> of 100%</span></div>
                {el.rag && <StatusPill rag={el.rag as Rag} />}
              </div>
              {isKpi && (
                <div className="mt-1 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">{fmtValue(el.actual, el.unit)}</span> / {fmtValue(el.target, el.unit)}
                  {el.metricName && <span className="text-slate-400"> · {el.metricName}</span>}
                </div>
              )}
              <div className="mt-3"><ProgressBar percent={el.percent} rag={(el.rag as Rag) ?? "to_do"} width={480} /></div>
              {chartData.length > 1 && (
                <div className="h-40 mt-4 -ml-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <XAxis dataKey="x" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <YAxis hide domain={["auto", "auto"]} />
                      <Tooltip formatter={(v: any) => fmtValue(v, el.unit)} />
                      <ReferenceLine x={chartData[chartData.length - 1].x} stroke="#e2e8f0" />
                      <Line type="monotone" dataKey="v" stroke={RAG_COLOR[(el.rag as Rag) ?? "to_do"]} strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 px-5 border-b border-slate-200 mt-4 overflow-x-auto">
              {TABS.map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`pb-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500"}`}>
                  {t}{t === "Updates" && el.updates?.length ? ` (${el.updates.length})` : ""}
                </button>
              ))}
            </div>

            <div className="px-5 py-4 flex-1">
              {tab === "Details" && (
                <div className="space-y-5">
                  <Field label="Description">{el.description || <span className="text-slate-400">Add description…</span>}</Field>
                  {el.owner && (
                    <Field label="Owner">
                      <div className="flex items-center gap-2"><Avatar name={el.owner.name} size={28} />
                        <div><div className="text-sm font-medium text-slate-700">{el.owner.name}</div><div className="text-xs text-slate-400">{el.owner.email}</div></div>
                      </div>
                    </Field>
                  )}
                  {el.contributesTo && (
                    <Field label="Contributes to">
                      <div className="flex items-center gap-2 text-sm bg-slate-50 rounded-lg p-2.5">
                        <Link2 size={15} className="text-indigo-500" /><span className="font-medium text-slate-700">{el.contributesTo.title}</span>
                        <span className="text-xs text-slate-400">· {el.contributesTo.planName}</span>
                      </div>
                    </Field>
                  )}
                  {isKpi && <TargetAssignments el={el} />}
                  <Field label={`Comments (${el.comments?.length ?? 0})`}>
                    <div className="space-y-3">
                      {el.comments?.map((c: any) => (
                        <div key={c.id} className="flex gap-2"><Avatar name={c.author} size={26} />
                          <div className="bg-slate-50 rounded-lg px-3 py-2 flex-1"><div className="text-xs font-semibold text-slate-700">{c.author}</div><div className="text-sm text-slate-600">{c.body}</div></div>
                        </div>
                      ))}
                      <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 h-10 text-slate-400 text-sm"><MessageSquare size={15} /> Add a comment…</div>
                    </div>
                  </Field>
                </div>
              )}
              {tab === "Updates" && (
                <div className="space-y-3">
                  {el.updates?.length ? el.updates.map((u: any) => (
                    <div key={u.id} className="border border-slate-200 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div className="font-semibold text-sm text-slate-800">{u.title}</div>{u.rag && <StatusPill rag={u.rag as Rag} />}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">{u.author} · {fmtDate(u.postedAt)} · {fmtPct(u.percent)}</div>
                      <div className="mt-2 space-y-1.5">
                        {Object.entries(u.answers).map(([q, a]: any) => (
                          <div key={q}><div className="text-xs font-semibold text-slate-500">{q}</div><div className="text-sm text-slate-600">{a}</div></div>
                        ))}
                      </div>
                    </div>
                  )) : <div className="text-slate-400 text-sm">No updates posted yet. Click “Post update”.</div>}
                </div>
              )}
              {["Success criteria", "Risks", "Relationships", "Activity"].includes(tab) && (
                <div className="text-sm text-slate-400 py-8 text-center">{tab} — scaffolded tab (later phases, blueprint §6 / §22).</div>
              )}
            </div>
          </>
        )}
      </aside>
      {posting && el && <PostUpdateModal el={el} onClose={() => setPosting(false)} />}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">{label}</div>
      <div className="text-sm text-slate-600">{children}</div>
    </div>
  );
}

// ---- Target assignments (§15 NEW layer) ----
function TargetAssignments({ el }: { el: any }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const { data: roles } = useQuery({ queryKey: ["roles"], queryFn: api.roles });
  const { data: users } = useQuery({ queryKey: ["users"], queryFn: api.users });
  const [assignee, setAssignee] = useState("");
  const [target, setTarget] = useState("");
  const [weight, setWeight] = useState("1");

  const invalidate = () => { qc.invalidateQueries({ queryKey: ["element", el.id] }); };
  const create = useMutation({
    mutationFn: () => {
      const [kind, id] = assignee.split(":");
      return api.createAssignment(el.id, { roleId: kind === "role" ? id : undefined, userId: kind === "user" ? id : undefined, targetValue: target, weight: Number(weight) });
    },
    onSuccess: () => { setAdding(false); setAssignee(""); setTarget(""); setWeight("1"); invalidate(); },
  });
  const remove = useMutation({ mutationFn: (id: string) => api.deleteAssignment(id), onSuccess: invalidate });

  return (
    <Field label="Target assignments (role / employee)">
      <div className="space-y-1.5">
        {el.targetAssignments?.map((a: any) => (
          <div key={a.id} className="group flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2">
            <span className="text-slate-600">{a.role ?? a.assignee ?? "Direct owner"}</span>
            <div className="flex items-center gap-3">
              <span className="font-semibold text-slate-800">{fmtValue(a.target, el.unit)} <span className="text-xs font-normal text-slate-400">· weight {a.weight}</span></span>
              <button onClick={() => remove.mutate(a.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
        {!el.targetAssignments?.length && <div className="text-xs text-slate-400">No assignments yet.</div>}

        {adding ? (
          <div className="border border-indigo-200 rounded-lg p-3 space-y-2 bg-indigo-50/40">
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="w-full text-sm border border-slate-200 rounded-md px-2 h-8 bg-white">
              <option value="">Choose role or employee…</option>
              <optgroup label="Roles">{roles?.map((r: any) => <option key={r.id} value={`role:${r.id}`}>{r.title}</option>)}</optgroup>
              <optgroup label="Employees">{users?.map((u: any) => <option key={u.id} value={`user:${u.id}`}>{u.name}</option>)}</optgroup>
            </select>
            <div className="flex gap-2">
              <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target value" className="flex-1 text-sm border border-slate-200 rounded-md px-2 h-8" />
              <input value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight" className="w-20 text-sm border border-slate-200 rounded-md px-2 h-8" />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setAdding(false)} className="text-xs font-semibold text-slate-500 px-2 h-7">Cancel</button>
              <button disabled={!assignee || create.isPending} onClick={() => create.mutate()} className="text-xs font-semibold text-white bg-indigo-600 rounded-md px-3 h-7 disabled:opacity-50">Add</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="flex items-center gap-1 text-xs font-semibold text-indigo-600 mt-1"><Plus size={13} /> Assign to role / employee</button>
        )}
      </div>
    </Field>
  );
}

// ---- Post update modal (review loop) ----
const AI_SUGGESTIONS: Record<string, string[]> = {
  "What were the wins this quarter?": ["Beat target on the headline metric with room to spare.", "Two regions ahead of plan; momentum building into next quarter."],
  "What were the challenges this quarter?": ["One region tracking behind; corrective actions in flight.", "Timeline pressure on a dependent workstream."],
};

function PostUpdateModal({ el, onClose }: { el: any; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: templates } = useQuery({ queryKey: ["update-templates"], queryFn: api.updateTemplates });
  const tmpl = templates?.[0];
  const questions: string[] = tmpl?.questions ?? ["What were the wins this quarter?", "What were the challenges this quarter?"];
  const [title, setTitle] = useState(`Update for ${new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" })}`);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [percent, setPercent] = useState<number>(el.percent ?? 50);

  const post = useMutation({
    mutationFn: () => api.postUpdate(el.id, { title, answers, percent }),
    onSuccess: () => {
      ["element", "feed", "mywork"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      qc.invalidateQueries({ queryKey: ["element", el.id] });
      qc.invalidateQueries({ queryKey: ["tree"] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto scrollbar-thin shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 h-14 border-b border-slate-100 sticky top-0 bg-white">
          <div className="font-bold text-slate-900">Post an update <span className="text-slate-400 font-normal">· {el.title}</span></div>
          <div className="flex items-center gap-2">
            <button onClick={() => post.mutate()} disabled={post.isPending} className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg h-9 px-3 text-sm font-semibold disabled:opacity-50"><Send size={15} /> Post update</button>
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"><X size={18} /></button>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div className="text-xs text-slate-400">Template: <span className="font-semibold text-slate-600">{tmpl?.name ?? "Monthly Update"}</span></div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full mt-1 border border-slate-200 rounded-lg px-3 h-10 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Progress %</label>
            <div className="flex items-center gap-3 mt-1">
              <input type="range" min={0} max={130} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className="flex-1 accent-indigo-600" />
              <span className="w-14 text-right font-bold text-slate-800 tabular-nums">{percent}%</span>
            </div>
          </div>
          {questions.map((q) => (
            <div key={q}>
              <label className="text-sm font-semibold text-slate-700">{q}</label>
              <textarea value={answers[q] ?? ""} onChange={(e) => setAnswers({ ...answers, [q]: e.target.value })} rows={2}
                className="w-full mt-1 border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="Write, or insert an AI suggestion below…" />
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-violet-600"><Sparkles size={12} /> Tapestry AI suggestions</div>
                {(AI_SUGGESTIONS[q] ?? []).map((s) => (
                  <button key={s} onClick={() => setAnswers({ ...answers, [q]: (answers[q] ? answers[q] + " " : "") + s })}
                    className="block text-left w-full text-xs text-slate-600 bg-violet-50 hover:bg-violet-100 rounded-md px-2 py-1.5">
                    <span className="text-violet-500 font-semibold mr-1">insert →</span>{s}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="text-[11px] text-slate-400 border-t border-slate-100 pt-3">Posting writes a dated snapshot: it sets this element’s %, RAG and a point on the trend chart, and pushes cards into the Home feeds (blueprint §8).</div>
        </div>
      </div>
    </div>
  );
}
