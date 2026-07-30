import Fastify from "fastify";
import cors from "@fastify/cors";
import { db } from "./db.js";
import { kpiPercent, ragFromPercent, weightedAverage, round } from "./rollup.js";
import { evalFormula, extractRefs } from "./formula.js";

const app = Fastify({ logger: false });
await app.register(cors, { origin: true });

const PORT = Number(process.env.PORT ?? 3001);

// ---- helpers ----
async function currentWorkspace() {
  const ws = await db.workspace.findFirst();
  if (!ws) throw new Error("No workspace seeded. Run: npm run seed");
  return ws;
}
async function currentUser() {
  // auth stubbed: the CEO is the logged-in user (Blueprint demo persona)
  return db.user.findFirst({ where: { title: "CEO" } });
}

type Raw = Awaited<ReturnType<typeof loadElements>>[number];

async function loadElements(workspaceId: string) {
  const planIds = (await db.plan.findMany({ where: { workspaceId }, select: { id: true } })).map((p) => p.id);
  return db.strategyElement.findMany({
    where: { planId: { in: planIds } },
    include: {
      type: true,
      owner: true,
      cycle: true,
      plan: { select: { id: true, name: true, color: true } },
      bindings: { include: { metric: true } },
      updates: { orderBy: { postedAt: "desc" } },
      _count: { select: { children: true, comments: true } },
    },
  });
}

// Compute percent + rag for a node given its resolved children (already computed)
function computeNode(el: Raw, childResults: { percent: number | null; weight?: number }[]) {
  // 1) KPI / measure bound to a metric
  if (el.bindings.length > 0) {
    const b = el.bindings[0];
    const actual = b.metric.currentValue;
    const pct = kpiPercent(actual, b.targetValue, b.metric.trendDirection);
    return { percent: pct, rag: ragFromPercent(pct), actual, target: b.targetValue, unit: b.metric.unit, metricName: b.metric.name, metricId: b.metricId };
  }
  // 2) latest posted update drives objectives/pillars
  if (el.updates.length > 0) {
    const u = el.updates[0];
    return { percent: u.percentComplete ?? null, rag: (u.statusRag as any) ?? ragFromPercent(u.percentComplete), actual: null, target: null, unit: null, metricName: null, metricId: null };
  }
  // 3) roll up from children
  if (childResults.length > 0) {
    const pct = weightedAverage(childResults);
    return { percent: pct, rag: ragFromPercent(pct), actual: null, target: null, unit: null, metricName: null, metricId: null };
  }
  // 4) stored value (work items)
  if (el.percentComplete !== null && el.percentComplete !== undefined) {
    return { percent: el.percentComplete, rag: (el.statusRag as any) ?? ragFromPercent(el.percentComplete), actual: null, target: null, unit: null, metricName: null, metricId: null };
  }
  // 5) nothing tracked yet
  return { percent: null, rag: "to_do" as const, actual: null, target: null, unit: null, metricName: null, metricId: null };
}

function serialize(el: Raw, computed: ReturnType<typeof computeNode>, cascaded: boolean, children: any[]) {
  return {
    id: el.id,
    title: el.title,
    description: el.description,
    typeKey: el.type.key,
    typeName: el.type.name,
    category: el.type.category,
    color: el.type.color,
    icon: el.type.icon,
    planId: el.plan.id,
    planName: el.plan.name,
    planColor: el.plan.color,
    ownerName: el.owner?.name ?? null,
    ownerTitle: el.owner?.title ?? null,
    cycleName: el.cycle?.name ?? null,
    startDate: el.startDate,
    targetDate: el.targetDate,
    percent: round(computed.percent),
    rag: computed.rag,
    actual: computed.actual,
    target: computed.target,
    unit: computed.unit,
    metricName: computed.metricName,
    metricId: computed.metricId,
    contributesToElementId: el.contributesToElementId,
    cascaded,
    commentCount: el._count.comments,
    updateCount: el.updates.length,
    children,
  };
}

// Build a tree for a plan. Roots = top-level elements of the plan.
// Children = same-plan child elements + cross-plan elements that contribute to it.
function buildTree(all: Raw[], planId: string) {
  const byParent = new Map<string, Raw[]>();
  const byContributesTo = new Map<string, Raw[]>();
  for (const e of all) {
    if (e.parentElementId) {
      (byParent.get(e.parentElementId) ?? byParent.set(e.parentElementId, []).get(e.parentElementId)!).push(e);
    }
    if (e.contributesToElementId) {
      (byContributesTo.get(e.contributesToElementId) ?? byContributesTo.set(e.contributesToElementId, []).get(e.contributesToElementId)!).push(e);
    }
  }
  const sortFn = (a: Raw, b: Raw) => a.sortOrder - b.sortOrder;

  function node(el: Raw): { view: any; percent: number | null } {
    const sameChildren = (byParent.get(el.id) ?? []).sort(sortFn);
    const crossChildren = (byContributesTo.get(el.id) ?? []).filter((c) => c.planId !== el.planId).sort(sortFn);
    const childViews: any[] = [];
    const childResults: { percent: number | null }[] = [];
    for (const c of sameChildren) {
      const r = node(c);
      childViews.push(r.view);
      childResults.push({ percent: r.percent });
    }
    for (const c of crossChildren) {
      const r = node(c);
      childViews.push(r.view);
      childResults.push({ percent: r.percent });
    }
    const computed = computeNode(el, childResults);
    return { view: serialize(el, computed, el.planId !== planId, childViews), percent: computed.percent };
  }

  const roots = all
    .filter((e) => e.planId === planId && !e.parentElementId && !e.contributesToElementId)
    .sort(sortFn);
  return roots.map((r) => node(r).view);
}


async function recalcMetric(metricId: string) {
  const m = await db.metric.findUnique({ where: { id: metricId } });
  if (!m || m.sourceType !== "calculated" || !m.formula) return null;
  const ws = await currentWorkspace();
  const refs = extractRefs(m.formula);
  const refMetrics = await db.metric.findMany({ where: { workspaceId: ws.id, name: { in: refs } } });
  const values: Record<string, number> = {};
  for (const r of refMetrics) if (r.currentValue != null) values[r.name] = r.currentValue;
  const result = evalFormula(m.formula, values);
  if (result === null) return null;
  const prev = m.currentValue;
  const changePct = prev && prev !== 0 ? round(((result - prev) / Math.abs(prev)) * 100) : null;
  await db.metric.update({ where: { id: m.id }, data: { currentValue: result, changePct } });
  await db.metricValue.create({ data: { metricId: m.id, period: new Date(), value: result } });
  return result;
}

async function recalcDependents(changedMetricName: string) {
  const ws = await currentWorkspace();
  const calc = await db.metric.findMany({ where: { workspaceId: ws.id, sourceType: "calculated" } });
  for (const c of calc) if (c.formula && extractRefs(c.formula).includes(changedMetricName)) await recalcMetric(c.id);
}

// ---- routes ----
app.get("/api/health", async () => ({ ok: true }));

app.get("/api/workspace", async () => {
  const ws = await currentWorkspace();
  const [cycles, user] = await Promise.all([
    db.strategyCycle.findMany({ where: { workspaceId: ws.id } }),
    currentUser(),
  ]);
  return { workspace: ws, cycles, currentUser: user };
});

app.get("/api/users", async () => {
  const ws = await currentWorkspace();
  return db.user.findMany({ where: { workspaceId: ws.id } });
});

app.get("/api/element-types", async () => {
  const ws = await currentWorkspace();
  const types = await db.strategyElementType.findMany({ where: { workspaceId: ws.id } });
  const counts = await db.strategyElement.groupBy({ by: ["typeId"], _count: true });
  const cmap = new Map(counts.map((c) => [c.typeId, c._count]));
  return types.map((t) => ({ ...t, allowedParents: JSON.parse(t.allowedParents), count: cmap.get(t.id) ?? 0 }));
});

app.get("/api/strategy-model", async () => {
  const ws = await currentWorkspace();
  const types = await db.strategyElementType.findMany({ where: { workspaceId: ws.id } });
  const nodes = types.map((t) => ({ key: t.key, name: t.name, category: t.category, color: t.color, description: t.description }));
  const edges: { from: string; to: string }[] = [];
  for (const t of types) {
    for (const p of JSON.parse(t.allowedParents) as string[]) edges.push({ from: p, to: t.key });
  }
  return { nodes, edges };
});

app.get("/api/plans", async () => {
  const ws = await currentWorkspace();
  const plans = await db.plan.findMany({
    where: { workspaceId: ws.id },
    include: {
      owner: true, team: true, parentPlan: { select: { id: true, name: true } },
      collaborators: { include: { user: true } },
      elements: { include: { type: true } },
    },
  });
  return plans.map((p) => {
    const focusAreas = p.elements.filter((e) => e.type.category === "grouping").length;
    const objectives = p.elements.filter((e) => e.type.category === "objective").length;
    return {
      id: p.id, name: p.name, type: p.type, color: p.color,
      ownerName: p.owner.name, ownerTitle: p.owner.title,
      teamName: p.team?.name ?? null,
      parentPlan: p.parentPlan,
      focusAreas, objectives,
      contributors: p.collaborators.map((c) => ({ name: c.user.name })),
    };
  });
});

app.get("/api/plans/:id", async (req) => {
  const { id } = req.params as { id: string };
  const p = await db.plan.findUnique({
    where: { id },
    include: {
      owner: true, team: true, parentPlan: { select: { id: true, name: true } },
      children: { select: { id: true, name: true, type: true, color: true } },
      collaborators: { include: { user: true } },
    },
  });
  if (!p) throw app.httpErrors?.notFound?.("plan") ?? new Error("not found");
  return {
    id: p.id, name: p.name, type: p.type, color: p.color,
    vision: p.vision, mission: p.mission, values: p.values,
    owner: { name: p.owner.name, title: p.owner.title },
    teamName: p.team?.name ?? null,
    parentPlan: p.parentPlan,
    children: p.children,
    collaborators: p.collaborators.map((c) => ({ name: c.user.name })),
  };
});

app.get("/api/plans/:id/tree", async (req) => {
  const { id } = req.params as { id: string };
  const ws = await currentWorkspace();
  const all = await loadElements(ws.id);
  return buildTree(all, id);
});

app.get("/api/elements/:id", async (req) => {
  const { id } = req.params as { id: string };
  const el = await db.strategyElement.findUnique({
    where: { id },
    include: {
      type: true, owner: true, cycle: true, plan: { select: { id: true, name: true, color: true } },
      bindings: { include: { metric: { include: { values: { orderBy: { period: "asc" } } } } } },
      updates: { orderBy: { postedAt: "desc" }, include: { author: true } },
      comments: { orderBy: { createdAt: "asc" }, include: { author: true } },
      collaborators: { include: { user: true } },
      contributesTo: { include: { plan: { select: { name: true } }, type: true } },
      targetAssignments: { include: { role: true } },
    },
  });
  if (!el) throw new Error("not found");
  const wsForUsers = await currentWorkspace();
  const usersMap = new Map((await db.user.findMany({ where: { workspaceId: wsForUsers.id } })).map((u) => [u.id, u.name]));
  const childResults: { percent: number | null }[] = []; // detail view uses own metric/update, not children rollup
  const ws = await currentWorkspace();
  // compute using same rules (approx; children rollup omitted in detail)
  let computed;
  if (el.bindings.length > 0) {
    const b = el.bindings[0];
    const pct = kpiPercent(b.metric.currentValue, b.targetValue, b.metric.trendDirection);
    computed = { percent: pct, rag: ragFromPercent(pct), actual: b.metric.currentValue, target: b.targetValue, unit: b.metric.unit, metricName: b.metric.name };
  } else if (el.updates.length > 0) {
    const u = el.updates[0];
    computed = { percent: u.percentComplete, rag: u.statusRag, actual: null, target: null, unit: null, metricName: null };
  } else {
    computed = { percent: el.percentComplete, rag: el.statusRag ?? "to_do", actual: null, target: null, unit: null, metricName: null };
  }
  return {
    id: el.id, title: el.title, description: el.description,
    typeKey: el.type.key, typeName: el.type.name, category: el.type.category, color: el.type.color,
    planId: el.plan.id, planName: el.plan.name,
    owner: el.owner ? { name: el.owner.name, title: el.owner.title, email: el.owner.email } : null,
    collaborators: el.collaborators.map((c) => ({ name: c.user.name })),
    cycleName: el.cycle?.name ?? null, startDate: el.startDate, targetDate: el.targetDate,
    percent: round(computed.percent ?? null), rag: computed.rag,
    actual: computed.actual, target: computed.target, unit: computed.unit, metricName: computed.metricName,
    contributesTo: el.contributesTo ? { id: el.contributesTo.id, title: el.contributesTo.title, planName: el.contributesTo.plan.name, typeName: el.contributesTo.type.name } : null,
    targetAssignments: el.targetAssignments.map((a) => ({ id: a.id, role: a.role?.title ?? null, assignee: a.userId ? (usersMap.get(a.userId) ?? null) : null, target: a.targetValue, targetDate: a.targetDate, weight: a.weight })),
    history: el.bindings[0]?.metric.values.map((v) => ({ period: v.period, value: v.value })) ?? [],
    updates: el.updates.map((u) => ({ id: u.id, title: u.title, author: u.author.name, postedAt: u.postedAt, percent: u.percentComplete, rag: u.statusRag, answers: JSON.parse(u.answers) })),
    comments: el.comments.map((c) => ({ id: c.id, author: c.author.name, body: c.body, createdAt: c.createdAt })),
  };
});

app.get("/api/metrics", async () => {
  const ws = await currentWorkspace();
  const metrics = await db.metric.findMany({ where: { workspaceId: ws.id }, include: { _count: { select: { bindings: true } } }, orderBy: { name: "asc" } });
  return metrics.map((m) => ({ id: m.id, name: m.name, sourceType: m.sourceType, unit: m.unit, currentValue: m.currentValue, changePct: m.changePct, aggregation: m.aggregation, trendDirection: m.trendDirection, groupCadence: m.groupCadence, measureCount: m._count.bindings }));
});

app.get("/api/metrics/:id", async (req) => {
  const { id } = req.params as { id: string };
  const m = await db.metric.findUnique({ where: { id }, include: { values: { orderBy: { period: "asc" } } } });
  if (!m) throw new Error("not found");
  return { ...m, formulaRefs: m.formula ? extractRefs(m.formula) : [], values: m.values.map((v) => ({ period: v.period, value: v.value })) };
});

app.get("/api/metrics/:id/measures", async (req) => {
  const { id } = req.params as { id: string };
  const bindings = await db.measureBinding.findMany({
    where: { metricId: id },
    include: { element: { include: { plan: { select: { name: true } }, owner: true, parent: { select: { title: true } } } } },
  });
  const m = await db.metric.findUnique({ where: { id } });
  return bindings.map((b) => {
    const pct = kpiPercent(m?.currentValue, b.targetValue, m?.trendDirection);
    return { elementId: b.elementId, title: b.element.title, planName: b.element.plan.name, objective: b.element.parent?.title ?? null, owner: b.element.owner?.name ?? null, target: b.targetValue, percent: round(pct), rag: ragFromPercent(pct) };
  });
});

app.post("/api/metrics/:id/recalc", async (req) => {
  const { id } = req.params as { id: string };
  const r = await recalcMetric(id);
  return { ok: true, currentValue: r };
});

app.get("/api/metrics/:id/tree", async (req) => {
  const { id } = req.params as { id: string };
  const ws = await currentWorkspace();
  const m = await db.metric.findUnique({ where: { id } });
  if (!m) throw new Error("not found");
  const refs = m.formula ? extractRefs(m.formula) : [];
  const children = await db.metric.findMany({ where: { workspaceId: ws.id, name: { in: refs } } });
  return { id: m.id, name: m.name, sourceType: m.sourceType, unit: m.unit, currentValue: m.currentValue, formula: m.formula, children: children.map((c) => ({ id: c.id, name: c.name, sourceType: c.sourceType, unit: c.unit, currentValue: c.currentValue })) };
});

app.get("/api/home/mywork", async () => {
  const user = await currentUser();
  const ws = await currentWorkspace();
  if (!user) return { summary: { total: 0, onTrack: 0 }, rows: [] };
  const all = await loadElements(ws.id);
  const mine = all.filter((e) => e.ownerUserId === user.id);
  const rows = mine.map((el) => {
    const c = computeNode(el, []);
    return { id: el.id, title: el.title, typeName: el.type.name, category: el.type.category, planName: el.plan.name, planColor: el.plan.color, ownerName: el.owner?.name ?? null, targetDate: el.targetDate, percent: round(c.percent), rag: c.rag };
  });
  const scored = rows.filter((r) => r.rag !== "to_do");
  const good = rows.filter((r) => r.rag === "on_track" || r.rag === "exceeded").length;
  return { summary: { total: rows.length, onTrackPct: rows.length ? Math.round((good / rows.length) * 100) : 0 }, rows };
});

app.get("/api/home/feed", async () => {
  const ws = await currentWorkspace();
  const user = await currentUser();
  const updates = await db.progressUpdate.findMany({
    where: { element: { plan: { workspaceId: ws.id } } },
    orderBy: { postedAt: "desc" }, take: 12,
    include: { author: true, element: { include: { type: true, cycle: true, plan: { select: { name: true } } } } },
  });
  const notifications = user ? await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }) : [];
  return {
    updates: updates.map((u) => ({ id: u.id, elementId: u.elementId, title: u.element.title, typeName: u.element.type.name, cycleName: u.element.cycle?.name ?? null, planName: u.element.plan.name, author: u.author.name, postedAt: u.postedAt, percent: u.percentComplete, rag: u.statusRag })),
    notifications: notifications.map((n) => ({ id: n.id, text: n.text, createdAt: n.createdAt, read: n.read })),
  };
});

// Post an update — recompute snapshot (demonstrates the review loop)
app.post("/api/elements/:id/updates", async (req) => {
  const { id } = req.params as { id: string };
  const body = req.body as { title: string; answers: Record<string, string>; percent: number };
  const user = await currentUser();
  const tmpl = await db.updateTemplate.findFirst();
  const pct = Number(body.percent);
  const u = await db.progressUpdate.create({
    data: { elementId: id, authorUserId: user!.id, title: body.title, templateId: tmpl?.id, answers: JSON.stringify(body.answers ?? {}), percentComplete: pct, statusRag: ragFromPercent(pct) },
  });
  return { ok: true, id: u.id };
});


// ---- Phase 2: update templates, roles, target assignments ----
app.get("/api/update-templates", async () => {
  const ws = await currentWorkspace();
  const ts = await db.updateTemplate.findMany({ where: { workspaceId: ws.id } });
  return ts.map((t) => ({ id: t.id, name: t.name, questions: JSON.parse(t.questions) as string[] }));
});

app.get("/api/roles", async () => {
  const ws = await currentWorkspace();
  const roles = await db.role.findMany({ where: { workspaceId: ws.id }, include: { assignments: { include: { user: true } }, team: true } });
  return roles.map((r) => ({ id: r.id, title: r.title, team: r.team?.name ?? null, holders: r.assignments.map((a) => a.user.name) }));
});

app.post("/api/elements/:id/target-assignments", async (req) => {
  const { id } = req.params as { id: string };
  const b = req.body as { roleId?: string; userId?: string; targetValue?: number; targetDate?: string; weight?: number };
  const a = await db.kpiTargetAssignment.create({
    data: {
      elementId: id,
      roleId: b.roleId || null,
      userId: b.userId || null,
      targetValue: b.targetValue != null && b.targetValue !== ("" as any) ? Number(b.targetValue) : null,
      targetDate: b.targetDate ? new Date(b.targetDate) : null,
      weight: b.weight != null ? Number(b.weight) : 1,
    },
  });
  return { ok: true, id: a.id };
});

app.delete("/api/target-assignments/:id", async (req) => {
  const { id } = req.params as { id: string };
  await db.kpiTargetAssignment.delete({ where: { id } });
  return { ok: true };
});


// ---- Phase 2b: Request updates (§8.2) ----
async function elementIdsForScope(planId: string | undefined, elementIds: string[] | undefined) {
  if (elementIds && elementIds.length) return elementIds;
  if (planId) {
    const ws = await currentWorkspace();
    const all = await loadElements(ws.id);
    return all.filter((e) => e.planId === planId).map((e) => e.id);
  }
  return [];
}

async function buildDeliveries(ids: string[], maxDays: number) {
  // find owners of scoped elements whose latest update is older than maxDays (or never)
  const els = await db.strategyElement.findMany({
    where: { id: { in: ids } },
    include: { owner: true, updates: { orderBy: { postedAt: "desc" }, take: 1 } },
  });
  const byOwner = new Map<string, { name: string; email: string; stale: boolean }>();
  const now = Date.now();
  for (const e of els) {
    if (!e.owner) continue;
    const last = e.updates[0]?.postedAt ? new Date(e.updates[0].postedAt).getTime() : 0;
    const stale = !last || (now - last) / 86400000 >= maxDays;
    const cur = byOwner.get(e.owner.id);
    byOwner.set(e.owner.id, { name: e.owner.name, email: e.owner.email, stale: (cur?.stale ?? false) || stale });
  }
  const deliveries: any[] = [];
  const chased: { userId: string; name: string }[] = [];
  for (const [uid, o] of byOwner) {
    if (!o.stale) continue; // only chase owners with stale data
    chased.push({ userId: uid, name: o.name });
    deliveries.push({ channel: "in_app", recipient: o.name, status: "delivered" });
    deliveries.push({ channel: "email", recipient: o.email, status: "simulated" });
    deliveries.push({ channel: "teams", recipient: o.name, status: "simulated" });
  }
  return { deliveries, chased };
}

app.get("/api/update-requests", async () => {
  const ws = await currentWorkspace();
  const rows = await db.updateRequest.findMany({ where: { workspaceId: ws.id }, orderBy: { createdAt: "desc" } });
  const users = new Map((await db.user.findMany({ where: { workspaceId: ws.id } })).map((u) => [u.id, u.name]));
  return rows.map((r) => ({
    id: r.id, title: r.title, description: r.description, owner: users.get(r.requestOwnerId) ?? null,
    dueDate: r.dueDate, maxDaysSinceUpdate: r.maxDaysSinceUpdate, status: r.status,
    scopeCount: (JSON.parse(r.elementIds) as string[]).length,
    deliveries: JSON.parse(r.deliveries), createdAt: r.createdAt, sentAt: r.sentAt,
  }));
});

app.post("/api/update-requests", async (req) => {
  const ws = await currentWorkspace();
  const user = await currentUser();
  const b = req.body as any;
  const ids = await elementIdsForScope(b.planId, b.elementIds);
  let deliveries: any[] = [];
  let status = "draft";
  let sentAt: Date | null = null;
  if (b.send) {
    const r = await buildDeliveries(ids, Number(b.maxDaysSinceUpdate ?? 7));
    deliveries = r.deliveries; status = "sent"; sentAt = new Date();
    // create in-app notifications for chased owners
    for (const c of r.chased) {
      await db.notification.create({ data: { workspaceId: ws.id, userId: c.userId, text: `${user?.name ?? "A leader"} requested a progress update: "${b.title}" — due soon.` } });
    }
  }
  const created = await db.updateRequest.create({
    data: {
      workspaceId: ws.id, title: b.title, description: b.description ?? null,
      requestOwnerId: user!.id, dueDate: b.dueDate ? new Date(b.dueDate) : null,
      maxDaysSinceUpdate: Number(b.maxDaysSinceUpdate ?? 7), templateId: b.templateId ?? null,
      elementIds: JSON.stringify(ids), status, sentAt, deliveries: JSON.stringify(deliveries),
    },
  });
  return { ok: true, id: created.id, chased: deliveries.filter((d) => d.channel === "in_app").length };
});

app.post("/api/update-requests/:id/send", async (req) => {
  const { id } = req.params as { id: string };
  const ws = await currentWorkspace();
  const user = await currentUser();
  const r = await db.updateRequest.findUnique({ where: { id } });
  if (!r) throw new Error("not found");
  const ids = JSON.parse(r.elementIds) as string[];
  const d = await buildDeliveries(ids, r.maxDaysSinceUpdate);
  for (const c of d.chased) await db.notification.create({ data: { workspaceId: ws.id, userId: c.userId, text: `${user?.name ?? "A leader"} requested a progress update: "${r.title}".` } });
  await db.updateRequest.update({ where: { id }, data: { status: "sent", sentAt: new Date(), deliveries: JSON.stringify(d.deliveries) } });
  return { ok: true, chased: d.chased.length };
});

// ---- Phase 2b: Integrations ingest (§11) ----
app.get("/api/integrations", async () => {
  const ws = await currentWorkspace();
  const rows = await db.integration.findMany({ where: { workspaceId: ws.id } });
  return rows.map((i) => ({ id: i.id, provider: i.provider, name: i.name, status: i.status, category: i.category }));
});

app.post("/api/integrations/:id/connect", async (req) => {
  const { id } = req.params as { id: string };
  await db.integration.update({ where: { id }, data: { status: "connected" } });
  return { ok: true };
});

// Generic connected-metric ingest: push an actual into a metric.
app.post("/api/integrations/ingest", async (req) => {
  const b = req.body as { metricId: string; value: number; period?: string };
  const m = await db.metric.findUnique({ where: { id: b.metricId }, include: { values: { orderBy: { period: "desc" }, take: 1 } } });
  if (!m) throw new Error("metric not found");
  const prev = m.values[0]?.value ?? m.currentValue ?? null;
  const value = Number(b.value);
  const period = b.period ? new Date(b.period) : new Date();
  await db.metricValue.create({ data: { metricId: m.id, period, value } });
  const changePct = prev && prev !== 0 ? round(((value - prev) / Math.abs(prev)) * 100) : null;
  await db.metric.update({ where: { id: m.id }, data: { currentValue: value, changePct } });
  await recalcDependents(m.name);
  return { ok: true, metricId: m.id, currentValue: value, changePct };
});

// CSV importer: body { metricId, csv } with lines "YYYY-MM-DD,value"
app.post("/api/integrations/import-csv", async (req) => {
  const b = req.body as { metricId: string; csv: string };
  const m = await db.metric.findUnique({ where: { id: b.metricId } });
  if (!m) throw new Error("metric not found");
  const rows = b.csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    .map((l) => l.split(",")).filter((c) => c.length >= 2 && !isNaN(Number(c[1])));
  let last: number | null = null;
  for (const [p, v] of rows) {
    const val = Number(v);
    await db.metricValue.create({ data: { metricId: m.id, period: new Date(p), value: val } });
    last = val;
  }
  if (last !== null) await db.metric.update({ where: { id: m.id }, data: { currentValue: last } });
  return { ok: true, imported: rows.length, currentValue: last };
});


// ---- Phase 3: Reports, Intelligence, Tapestry sources ----
async function flattenComputed(wsId: string) {
  const all = await loadElements(wsId);
  const planIds = [...new Set(all.map((e) => e.planId))];
  const map = new Map<string, any>();
  for (const pid of planIds) {
    const tree = buildTree(all, pid);
    const walk = (n: any) => { if (!map.has(n.id)) map.set(n.id, n); n.children.forEach(walk); };
    tree.forEach(walk);
  }
  return [...map.values()];
}

function reportData(nodes: any[], planCount: number) {
  const scored = nodes.filter((n) => n.rag && n.rag !== "to_do");
  const good = scored.filter((n) => n.rag === "on_track" || n.rag === "exceeded").length;
  const withPct = nodes.filter((n) => n.percent != null);
  const objectives = nodes.filter((n) => n.category === "objective").length;
  const summary = {
    plans: planCount,
    objectives,
    onTrackPct: scored.length ? Math.round((good / scored.length) * 100) : 0,
    progressPct: withPct.length ? Math.round(withPct.reduce((a, n) => a + n.percent, 0) / withPct.length) : 0,
  };
  const ragOrder = ["exceeded", "on_track", "at_risk", "behind", "to_do"];
  const relevant = nodes.filter((n) => n.category === "objective" || n.category === "measure" || n.category === "grouping");
  const byRag = ragOrder.map((r) => ({ rag: r, count: relevant.filter((n) => n.rag === r).length })).filter((x) => x.count > 0);
  const keyElements = nodes
    .filter((n) => n.category === "measure" || n.category === "objective" || n.category === "grouping")
    .sort((a, b) => (a.percent ?? 999) - (b.percent ?? 999))
    .slice(0, 8)
    .map((n) => ({ id: n.id, title: n.title, typeName: n.typeName, planName: n.planName, percent: n.percent, rag: n.rag, actual: n.actual, target: n.target, unit: n.unit }));
  return { summary, byRag, keyElements };
}

function generateNarrative(nodes: any[], lens: string, prompt?: string): string {
  const kpis = nodes.filter((n) => n.category === "measure" && n.rag && n.rag !== "to_do");
  const exceeded = kpis.filter((n) => n.rag === "exceeded");
  const risks = nodes.filter((n) => n.rag === "at_risk" || n.rag === "behind");
  const nm = (arr: any[], n = 3) => arr.slice(0, n).map((x) => `“${x.title}” (${x.percent ?? "—"}%)`).join(", ");
  if (lens === "wins_challenges")
    return `Wins: ${exceeded.length ? nm(exceeded) : "steady progress across measures"}. Challenges: ${risks.length ? nm(risks) : "no material risks flagged this period"}.`;
  if (lens === "risks")
    return risks.length
      ? `${risks.length} item(s) need attention. Highest concern: ${nm(risks, 4)}. Recommend a focused review and corrective actions before the next cadence.`
      : "No items are currently At Risk or Behind. Maintain the current operating rhythm.";
  if (lens === "custom")
    return `Custom analysis${prompt ? ` for “${prompt}”` : ""}: across ${nodes.length} tracked elements, ${exceeded.length} measure(s) are exceeding target while ${risks.length} are at risk. ${exceeded.length ? "Momentum leaders: " + nm(exceeded) + ". " : ""}${risks.length ? "Watch items: " + nm(risks) + "." : ""}`;
  // summary (default)
  return `Across the workspace, ${exceeded.length} measure(s) are exceeding target${exceeded.length ? " (" + nm(exceeded) + ")" : ""}. ${risks.length ? risks.length + " item(s) are tracking At Risk or Behind — notably " + nm(risks) + "." : "No items are currently at risk."} Overall execution is on a healthy trajectory for the cycle.`;
}

const DEFAULT_BLOCKS: Record<string, any[]> = {
  exec_quarterly: [{ type: "summary_strip", title: "At a glance" }, { type: "ai_overview", title: "Overview" }, { type: "health_pie", title: "Overall health" }, { type: "key_elements", title: "Key measures & outcomes" }],
  leaders_dashboard: [{ type: "summary_strip", title: "At a glance" }, { type: "health_pie", title: "Health" }, { type: "key_elements", title: "Team goals" }],
  focus_deep_dive: [{ type: "summary_strip", title: "At a glance" }, { type: "ai_overview", title: "Overview" }, { type: "key_elements", title: "Objectives & measures" }],
  scratch: [{ type: "summary_strip", title: "At a glance" }],
};

app.get("/api/reports", async () => {
  const ws = await currentWorkspace();
  const users = new Map((await db.user.findMany({ where: { workspaceId: ws.id } })).map((u) => [u.id, u.name]));
  const rows = await db.report.findMany({ where: { workspaceId: ws.id }, orderBy: { createdAt: "desc" } });
  return rows.map((r) => ({ id: r.id, name: r.name, template: r.template, access: r.access, owner: users.get(r.ownerUserId) ?? null, favorite: r.favorite, createdAt: r.createdAt }));
});

app.get("/api/reports/:id", async (req) => {
  const { id } = req.params as { id: string };
  const ws = await currentWorkspace();
  const r = await db.report.findUnique({ where: { id } });
  if (!r) throw new Error("not found");
  const users = new Map((await db.user.findMany({ where: { workspaceId: ws.id } })).map((u) => [u.id, u.name]));
  const planCount = await db.plan.count({ where: { workspaceId: ws.id } });
  const nodes = await flattenComputed(ws.id);
  const data = reportData(nodes, planCount);
  return {
    id: r.id, name: r.name, template: r.template, access: r.access, favorite: r.favorite,
    owner: users.get(r.ownerUserId) ?? null, blocks: JSON.parse(r.blocks),
    aiOverview: r.aiOverview, aiLens: r.aiLens, aiGeneratedAt: r.aiGeneratedAt,
    vision: (await db.plan.findFirst({ where: { workspaceId: ws.id, parentPlanId: null } }))?.vision ?? null,
    workspaceName: ws.name, ...data,
  };
});

app.post("/api/reports", async (req) => {
  const ws = await currentWorkspace();
  const user = await currentUser();
  const b = req.body as { name: string; template: string; focusAreaId?: string };
  const tmpl = b.template || "scratch";
  const r = await db.report.create({ data: { workspaceId: ws.id, name: b.name, template: tmpl, ownerUserId: user!.id, blocks: JSON.stringify(DEFAULT_BLOCKS[tmpl] ?? DEFAULT_BLOCKS.scratch), focusAreaId: b.focusAreaId ?? null } });
  return { ok: true, id: r.id };
});

app.patch("/api/reports/:id", async (req) => {
  const { id } = req.params as { id: string };
  const b = req.body as any;
  const data: any = {};
  if (b.name !== undefined) data.name = b.name;
  if (b.access !== undefined) data.access = b.access;
  if (b.favorite !== undefined) data.favorite = b.favorite;
  if (b.blocks !== undefined) data.blocks = JSON.stringify(b.blocks);
  await db.report.update({ where: { id }, data });
  return { ok: true };
});

app.post("/api/reports/:id/generate-overview", async (req) => {
  const { id } = req.params as { id: string };
  const ws = await currentWorkspace();
  const b = req.body as { lens?: string; prompt?: string };
  const lens = b.lens ?? "summary";
  const nodes = await flattenComputed(ws.id);
  const text = generateNarrative(nodes, lens, b.prompt);
  const now = new Date();
  await db.report.update({ where: { id }, data: { aiOverview: text, aiLens: lens, aiGeneratedAt: now } });
  return { text, lens, generatedAt: now, stub: true };
});

app.get("/api/insights/intelligence", async () => {
  const ws = await currentWorkspace();
  const nodes = await flattenComputed(ws.id);
  const signals: any[] = [];
  for (const n of nodes.filter((x) => x.category === "measure" && x.rag === "exceeded"))
    signals.push({ type: "opportunity", severity: "low", title: `${n.title} is exceeding target`, detail: `${n.percent}% of target on ${n.planName}. Consider reallocating or raising the bar.`, elementId: n.id });
  for (const n of nodes.filter((x) => x.rag === "behind"))
    signals.push({ type: "risk", severity: "high", title: `${n.title} is Behind`, detail: `${n.percent ?? "—"}% on ${n.planName}. Needs immediate attention.`, elementId: n.id });
  for (const n of nodes.filter((x) => x.rag === "at_risk"))
    signals.push({ type: "risk", severity: "medium", title: `${n.title} is At Risk`, detail: `${n.percent ?? "—"}% on ${n.planName}. Off the expected trajectory.`, elementId: n.id });
  const order: any = { high: 0, medium: 1, low: 2 };
  signals.sort((a, b) => order[a.severity] - order[b.severity]);
  return { generatedAt: new Date(), stub: true, signals };
});

app.get("/api/insights/alignment", async () => {
  const ws = await currentWorkspace();
  const plans = await db.plan.findMany({ where: { workspaceId: ws.id }, include: { owner: true, team: true, parentPlan: { select: { id: true, name: true } }, elements: { include: { type: true } } } });
  const nodes = await flattenComputed(ws.id);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return plans.map((p) => {
    const objs = p.elements.filter((e) => e.type.category === "objective");
    const risks = p.elements.filter((e) => { const n = nodeMap.get(e.id); return n && (n.rag === "at_risk" || n.rag === "behind"); }).length;
    const aligned = p.elements.filter((e) => e.contributesToElementId).length;
    const score = Math.max(1, Math.min(10, Math.round(7 + aligned - risks)));
    return { id: p.id, name: p.name, type: p.type, color: p.color, owner: p.owner.name, team: p.team?.name ?? null, parentPlan: p.parentPlan, objectives: objs.length, riskCount: risks, alignmentScore: score };
  });
});

app.get("/api/ai/sources", async () => {
  const ws = await currentWorkspace();
  const rows = await db.aiContextSource.findMany({ where: { workspaceId: ws.id }, orderBy: { connectedAt: "desc" } });
  return rows.map((r) => ({ id: r.id, kind: r.kind, ref: r.ref, connectedAt: r.connectedAt }));
});


// ---- Phase 4: Admin (§12) ----
app.get("/api/admin", async () => {
  const ws = await currentWorkspace();
  const [users, teams, cyclesRaw, roles, customFields] = await Promise.all([
    db.user.findMany({ where: { workspaceId: ws.id }, include: { memberships: { include: { team: true } } } }),
    db.team.findMany({ where: { workspaceId: ws.id }, include: { _count: { select: { members: true } } } }),
    db.strategyCycle.findMany({ where: { workspaceId: ws.id } }),
    db.role.findMany({ where: { workspaceId: ws.id }, include: { assignments: { include: { user: true } }, team: true } }),
    db.customField.findMany({ where: { workspaceId: ws.id }, orderBy: { createdAt: "asc" } }),
  ]);
  return {
    workspace: { id: ws.id, name: ws.name, timezone: ws.timezone, logoUrl: ws.logoUrl },
    users: users.map((u) => ({ id: u.id, name: u.name, email: u.email, title: u.title, systemRole: u.systemRole, teams: u.memberships.map((m) => m.team.name) })),
    teams: teams.map((t) => ({ id: t.id, name: t.name, members: t._count.members })),
    cycles: cyclesRaw.map((c) => ({ id: c.id, name: c.name, startDate: c.startDate, endDate: c.endDate })),
    roles: roles.map((r) => ({ id: r.id, title: r.title, team: r.team?.name ?? null, holders: r.assignments.map((a) => a.user.name) })),
    customFields: customFields.map((f) => ({ id: f.id, name: f.name, fieldType: f.fieldType, appliesTo: f.appliesTo })),
  };
});

app.patch("/api/workspace", async (req) => {
  const ws = await currentWorkspace();
  const b = req.body as { name?: string; timezone?: string };
  const data: any = {};
  if (b.name !== undefined) data.name = b.name;
  if (b.timezone !== undefined) data.timezone = b.timezone;
  await db.workspace.update({ where: { id: ws.id }, data });
  return { ok: true };
});

app.post("/api/custom-fields", async (req) => {
  const ws = await currentWorkspace();
  const b = req.body as { name: string; fieldType: string; appliesTo: string };
  const f = await db.customField.create({ data: { workspaceId: ws.id, name: b.name, fieldType: b.fieldType || "text", appliesTo: b.appliesTo || "element" } });
  return { ok: true, id: f.id };
});

app.delete("/api/custom-fields/:id", async (req) => {
  const { id } = req.params as { id: string };
  await db.customField.delete({ where: { id } });
  return { ok: true };
});

app.listen({ port: PORT, host: "0.0.0.0" }).then(() => console.log(`Cascade API on :${PORT}`));
