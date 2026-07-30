import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const D = (s: string) => new Date(s);
const CYCLE_START = "2024-01-01";
const CYCLE_END = "2027-12-31";

async function wipe() {
  // order matters for FK-free sqlite but keep tidy
  const tables = [
    "Report","AiContextSource","UpdateRequest","Integration",
    "Notification","Comment","ProgressUpdate","KpiTargetAssignment","MeasureBinding",
    "MetricValue","Metric","ElementCollaborator","StrategyElement","StrategyElementType",
    "PlanCollaborator","Plan","RoleAssignment","Role","TeamMember","User","Team",
    "UpdateTemplate","StrategyCycle","Workspace",
  ];
  for (const t of tables) {
    // @ts-ignore dynamic
    await db[t[0].toLowerCase() + t.slice(1)].deleteMany({});
  }
}

// monthly trend points ending near "today" (cycle year 2)
function monthly(base: number, n = 8, growth = 0.012) {
  const out: { period: Date; value: number }[] = [];
  const start = new Date("2025-06-01");
  let v = base * (1 - growth * n);
  for (let i = 0; i < n; i++) {
    const p = new Date(start);
    p.setMonth(p.getMonth() + i);
    v = v * (1 + growth);
    out.push({ period: p, value: Math.round(v) });
  }
  out[out.length - 1].value = base; // land on the stated current value
  return out;
}

async function main() {
  await wipe();

  const ws = await db.workspace.create({
    data: { name: "Meerkat Corporate", timezone: "America/New_York" },
  });

  const cycle = await db.strategyCycle.create({
    data: { workspaceId: ws.id, name: "24-27 Strategy Cycle", startDate: D(CYCLE_START), endDate: D(CYCLE_END) },
  });

  // ---- Teams ----
  const T = async (name: string) => db.team.create({ data: { workspaceId: ws.id, name } });
  const leadership = await T("Leadership Team");
  const globalOps = await T("Global Operations Team");
  const apacLead = await T("APAC Regional Leadership");
  const emeaLead = await T("EMEA Regional Leadership");
  const namerLead = await T("NAMER Regional Leadership");
  const namerSM = await T("NAMER Sales & Marketing");
  const namerOps = await T("NAMER Operations");

  // ---- Users ----
  const U = async (name: string, title: string, email: string) =>
    db.user.create({ data: { workspaceId: ws.id, name, title, email, avatarUrl: null } });
  const amelia = await U("Amelia Hawthorne", "CEO", "amelia@meerkat.example");
  const lucas = await U("Lucas Fairchild", "COO, Shared Services", "lucas@meerkat.example");
  const ranjit = await U("Ranjit Kumar", "SVP, APAC", "ranjit@meerkat.example");
  const chloe = await U("Chloe Marais", "SVP, EMEA", "chloe@meerkat.example");
  const michael = await U("Michael Patterson", "SVP, NAMER", "michael@meerkat.example");
  const abigail = await U("Abigail Davis", "Director, R&D", "abigail@meerkat.example");
  const liam = await U("Liam Johnson", "Director, Sales & Marketing", "liam@meerkat.example");
  const ethan = await U("Ethan Reed", "Director, Operations", "ethan@meerkat.example");
  const sarah = await U("Sarah Walker", "Director, Customer Service", "sarah@meerkat.example");
  const seline = await U("Seline Yardimci", "Strategy Analyst", "seline@meerkat.example");

  await db.teamMember.createMany({
    data: [
      { teamId: leadership.id, userId: amelia.id },
      { teamId: globalOps.id, userId: lucas.id },
      { teamId: apacLead.id, userId: ranjit.id },
      { teamId: emeaLead.id, userId: chloe.id },
      { teamId: namerLead.id, userId: michael.id },
      { teamId: namerSM.id, userId: liam.id },
      { teamId: namerOps.id, userId: ethan.id },
    ],
  });

  // ---- Role layer (NEW §15/§17) ----
  const roleNamerSales = await db.role.create({
    data: { workspaceId: ws.id, teamId: namerSM.id, title: "Regional Sales Head – NAMER" },
  });
  await db.roleAssignment.create({ data: { roleId: roleNamerSales.id, userId: liam.id, validFrom: D("2024-01-01") } });

  // ---- Update template ----
  const tmpl = await db.updateTemplate.create({
    data: {
      workspaceId: ws.id,
      name: "Mandatory Monthly Update",
      questions: JSON.stringify(["What were the wins this quarter?", "What were the challenges this quarter?"]),
    },
  });

  // ---- Strategy element types (§16 / §12.1) ----
  const typeDefs = [
    { key: "focus_area", name: "Strategic Pillar / Focus Area", category: "grouping", color: "#8b5cf6", icon: "layers", description: "Top grouping node aligning a theme of the strategy.", allowedParents: [] },
    { key: "corporate_objective", name: "Corporate objective", category: "objective", color: "#0ea5e9", icon: "target", description: "High-level goals driving company-wide strategy.", allowedParents: ["focus_area"] },
    { key: "corporate_kpi", name: "Corporate KPI", category: "measure", color: "#14b8a6", icon: "gauge", description: "Measures progress on company-wide goals.", allowedParents: ["corporate_objective"] },
    { key: "regional_objective", name: "Regional objective", category: "objective", color: "#6366f1", icon: "target", description: "Goals specific to a region's priorities.", allowedParents: ["corporate_objective"] },
    { key: "regional_kpi", name: "Regional KPI", category: "measure", color: "#14b8a6", icon: "gauge", description: "Monitors progress on goals within a region.", allowedParents: ["regional_objective"] },
    { key: "department_objective", name: "Department objective", category: "objective", color: "#6366f1", icon: "target", description: "Department-level goals contributing upward.", allowedParents: ["regional_objective"] },
    { key: "action", name: "Action", category: "work_item", color: "#f59e0b", icon: "check", description: "Smaller bits of work that contribute to something bigger.", allowedParents: ["regional_objective", "corporate_objective", "department_objective"] },
    { key: "project", name: "Project", category: "work_item", color: "#f97316", icon: "folder", description: "Break down a large piece of work into smaller tasks.", allowedParents: ["regional_objective", "department_objective"] },
    { key: "deliverable", name: "Deliverable", category: "work_item", color: "#a855f7", icon: "package", description: "A concrete output; may not yet have a metric.", allowedParents: ["regional_objective", "department_objective"] },
  ];
  const types: Record<string, string> = {};
  for (const t of typeDefs) {
    const row = await db.strategyElementType.create({
      data: { workspaceId: ws.id, key: t.key, name: t.name, category: t.category, color: t.color, icon: t.icon, description: t.description, allowedParents: JSON.stringify(t.allowedParents) },
    });
    types[t.key] = row.id;
  }

  // ---- Metrics (§7) ----
  const M = async (name: string, sourceType: string, unit: string, value: number, changePct: number, opts: Partial<{ aggregation: string; trendDirection: string; formula: string; provider: string }> = {}) => {
    const m = await db.metric.create({
      data: {
        workspaceId: ws.id, name, sourceType, unit, currentValue: value, changePct,
        aggregation: opts.aggregation ?? "sum",
        trendDirection: opts.trendDirection ?? "higher_better",
        formula: opts.formula ?? null,
        integrationProvider: opts.provider ?? (sourceType === "connected" ? "google_sheets" : null),
      },
    });
    if (sourceType !== "calculated") {
      await db.metricValue.createMany({ data: monthly(value).map((p) => ({ metricId: m.id, period: p.period, value: p.value })) });
    }
    return m;
  };

  const mGlobalRev = await M("GLOBAL – Revenue", "connected", "$", 12_572_082_341, 4.2);
  const mGlobalEbitda = await M("GLOBAL – EBITDA", "connected", "$", 3_050_000_000, 3.1);
  const mGlobalCapex = await M("GLOBAL – CAPEX", "connected", "$", 1_240_000_000, -1.4, { trendDirection: "lower_better" });
  const mGlobalCogs = await M("GLOBAL – COGS", "connected", "$", 6_800_000_000, -0.8, { trendDirection: "lower_better" });
  const mGlobalShare = await M("GLOBAL – Market Share", "connected", "%", 27.4, 0.6);
  const mNamerRev = await M("NAMER – Revenue", "connected", "$", 5_880_000_000, 3.8);
  const mEmeaRev = await M("EMEA – Revenue", "connected", "$", 4_650_000_000, 5.1);
  const mApacRev = await M("APAC – Revenue", "connected", "$", 2_040_000_000, 6.7);
  const mNamerOp = await M("NAMER – Operating Profit", "connected", "$", 1_410_000_000, 2.2);
  const mEmeaOp = await M("EMEA – Operating Profit", "connected", "$", 980_000_000, 1.9);
  const mApacOp = await M("APAC – Operating Profit", "connected", "$", 430_000_000, 4.4);
  const mNamerShare = await M("NAMER – Market Share", "manual", "%", 55, 1.1);
  const mEmeaShare = await M("EMEA – Market Share", "connected", "%", 22.3, 0.4);
  const mApacShare = await M("APAC – Market Share", "connected", "%", 15.8, 0.9);
  const mNamerAdv = await M("NAMER – Advertising Revenue", "connected", "$", 210_000_000, 7.3);
  const mConversion = await M("Conversion Rate", "manual", "%", 20, 2.0);
  const mTotalRev = await M("Total Revenue", "calculated", "$", 12_570_000_000, 4.1, { formula: "[NAMER – Revenue] + [EMEA – Revenue] + [APAC – Revenue]" });

  // ---- Plans (§5.2 tree) ----
  const P = async (name: string, type: string, ownerId: string, teamId: string, color: string, parentId: string | null, vmv?: { vision: string; mission: string; values: string }) =>
    db.plan.create({
      data: {
        workspaceId: ws.id, name, type, ownerUserId: ownerId, assignedTeamId: teamId, color,
        parentPlanId: parentId, vision: vmv?.vision, mission: vmv?.mission, values: vmv?.values,
      },
    });

  const corp = await P("Corporate Plan", "Corporate", amelia.id, leadership.id, "#6366f1", null, {
    vision: "To be the most trusted global partner in our category by 2027.",
    mission: "Grow durable, profitable revenue across every region while investing in our people and products.",
    values: "Customer obsession · Integrity · One team · Bias for action",
  });
  const shared = await P("Shared Services Plan", "Shared Services", lucas.id, globalOps.id, "#0ea5e9", corp.id);
  const apac = await P("APAC Plan", "Regional", ranjit.id, apacLead.id, "#f59e0b", corp.id);
  const emea = await P("EMEA Plan", "Regional", chloe.id, emeaLead.id, "#ec4899", corp.id);
  const namer = await P("NAMER Plan", "Regional", michael.id, namerLead.id, "#14b8a6", corp.id);
  const namerRnD = await P("NAMER – R&D Plan", "Team", abigail.id, namerLead.id, "#8b5cf6", namer.id);
  const namerSMPlan = await P("NAMER – Sales & Marketing Plan", "Team", liam.id, namerSM.id, "#f97316", namer.id);
  const namerSupply = await P("NAMER – Supply Chain Plan", "Team", ethan.id, namerOps.id, "#84cc16", namerSMPlan.id);
  const namerOpsPlan = await P("NAMER – Operations Plan", "Team", ethan.id, namerOps.id, "#06b6d4", namer.id);
  const namerProd = await P("NAMER – Production Plan", "Team", ethan.id, namerOps.id, "#22c55e", namerOpsPlan.id);
  const namerCS = await P("NAMER – Customer Service Plan", "Team", sarah.id, namerLead.id, "#eab308", namer.id);

  await db.planCollaborator.createMany({ data: [
    { planId: corp.id, userId: lucas.id }, { planId: corp.id, userId: michael.id },
    { planId: corp.id, userId: chloe.id }, { planId: corp.id, userId: ranjit.id },
  ]});

  // ---- Elements ----
  let order = 0;
  const E = async (planId: string, typeKey: string, title: string, ownerId: string | null, opts: Partial<{ parentId: string; percent: number; rag: string; startDate: string; targetDate: string; contributesTo: string; description: string }> = {}) =>
    db.strategyElement.create({
      data: {
        planId, typeId: types[typeKey], title, ownerUserId: ownerId,
        parentElementId: opts.parentId ?? null, strategyCycleId: cycle.id,
        percentComplete: opts.percent ?? null, statusRag: opts.rag ?? null,
        startDate: opts.startDate ? D(opts.startDate) : D(CYCLE_START),
        targetDate: opts.targetDate ? D(opts.targetDate) : D(CYCLE_END),
        contributesToElementId: opts.contributesTo ?? null,
        description: opts.description ?? null, sortOrder: order++,
      },
    });
  const bind = async (elementId: string, metricId: string, target: number) =>
    db.measureBinding.create({ data: { elementId, metricId, targetValue: target } });

  // Corporate Plan — Pillar 1
  const pillar1 = await E(corp.id, "focus_area", "Accelerate Revenue Growth", amelia.id, { description: "Grow top-line revenue across all regions." });
  const obj1 = await E(corp.id, "corporate_objective", "Expand market penetration to increase revenue in all regions", amelia.id, { parentId: pillar1.id });
  const kpi1 = await E(corp.id, "corporate_kpi", "Achieve $11.5B in global revenue", amelia.id, { parentId: obj1.id });
  await bind(kpi1.id, mGlobalRev.id, 11_500_000_000);
  await db.kpiTargetAssignment.create({ data: { elementId: kpi1.id, roleId: null, userId: amelia.id, targetValue: 11_500_000_000, targetDate: D(CYCLE_END), weight: 1 } });

  // Regional objective under corporate objective (with its own mixed children)
  const obj2 = await E(corp.id, "regional_objective", "Boost market share in NAMER through targeted campaigns", michael.id, { parentId: obj1.id });
  await E(corp.id, "action", "Launch Q3 integrated brand campaign", liam.id, { parentId: obj2.id, percent: 40, rag: "at_risk" });
  await E(corp.id, "deliverable", "Campaign creative pack", liam.id, { parentId: obj2.id }); // no tracking yet -> to_do
  const kpi2 = await E(corp.id, "regional_kpi", "Grow NAMER market share to 60%", michael.id, { parentId: obj2.id });
  await bind(kpi2.id, mNamerShare.id, 60);

  // Corporate Plan — Pillar 2
  const pillar2 = await E(corp.id, "focus_area", "Enhance Profitability and Cash Flow", amelia.id, { description: "Improve margin and disciplined capital use." });
  const obj3 = await E(corp.id, "corporate_objective", "Improve EBITDA margin across regions", lucas.id, { parentId: pillar2.id });
  const kpi3 = await E(corp.id, "corporate_kpi", "Achieve $3.2B global EBITDA", lucas.id, { parentId: obj3.id });
  await bind(kpi3.id, mGlobalEbitda.id, 3_200_000_000);
  const kpi4 = await E(corp.id, "corporate_kpi", "Reduce global COGS below $7B", lucas.id, { parentId: obj3.id });
  await bind(kpi4.id, mGlobalCogs.id, 7_000_000_000);

  // Cross-plan cascade: regional revenue KPIs live on regional plans, align to obj1
  const namerKpi = await E(namer.id, "regional_kpi", "Achieve $5.75B Revenue from NAMER", michael.id, { contributesTo: obj1.id });
  await bind(namerKpi.id, mNamerRev.id, 5_750_000_000);
  const emeaKpi = await E(emea.id, "regional_kpi", "Achieve $4.03B Revenue from EMEA", chloe.id, { contributesTo: obj1.id });
  await bind(emeaKpi.id, mEmeaRev.id, 4_030_000_000);
  const apacKpi = await E(apac.id, "regional_kpi", "Achieve $1.73B Revenue from APAC", ranjit.id, { contributesTo: obj1.id });
  await bind(apacKpi.id, mApacRev.id, 1_730_000_000);

  // NAMER Plan: a project + department objective aligning to obj2
  const proj1 = await E(namer.id, "project", "CRM & lead-routing revamp", liam.id, { percent: 65, rag: "on_track", contributesTo: obj2.id });
  const deptObj = await E(namerSMPlan.id, "department_objective", "Grow NAMER digital sales conversion", liam.id, { contributesTo: obj2.id });
  const convKpi = await E(namerSMPlan.id, "regional_kpi", "Lift conversion rate to 25%", liam.id, { parentId: deptObj.id });
  await bind(convKpi.id, mConversion.id, 25);
  await db.kpiTargetAssignment.create({ data: { elementId: convKpi.id, roleId: roleNamerSales.id, userId: liam.id, targetValue: 25, targetDate: D("2026-12-31"), weight: 1 } });

  // A couple of objectives on other regional plans so they aren't empty
  const emeaObj = await E(emea.id, "regional_objective", "Deepen enterprise accounts in EMEA", chloe.id, {});
  const apacObj = await E(apac.id, "regional_objective", "Enter two new APAC markets", ranjit.id, {});

  // ---- Progress updates (feeds + trend chart) ----
  const upd = async (elementId: string, authorId: string, title: string, wins: string, challenges: string, percent: number, rag: string, when: string) =>
    db.progressUpdate.create({ data: {
      elementId, authorUserId: authorId, title, templateId: tmpl.id,
      answers: JSON.stringify({ "What were the wins this quarter?": wins, "What were the challenges this quarter?": challenges }),
      percentComplete: percent, statusRag: rag, postedAt: D(when),
    }});
  await upd(obj1.id, amelia.id, "Update for Nov 2025", "APAC and EMEA both beat revenue targets; global run-rate ahead of plan.", "NAMER share growth is lagging the campaign timeline.", 82, "on_track", "2025-11-14");
  await upd(obj1.id, amelia.id, "Update for Jan 2026", "Global revenue exceeded $12.5B, well past the $11.5B target.", "Need to convert momentum into share gains in NAMER.", 89, "on_track", "2026-01-12");
  await upd(kpi1.id, amelia.id, "Update for Jan 2026", "Closed the year at $12.57B (112.9% of target).", "FX headwinds in APAC partially offset.", 112.9, "exceeded", "2026-01-12");
  await upd(obj2.id, michael.id, "Update for Jan 2026", "Brand campaign creative approved and in market.", "Share movement slower than modeled; at risk on the 60% target.", 74, "at_risk", "2026-01-15");

  // ---- Comments ----
  await db.comment.create({ data: { elementId: obj1.id, authorUserId: lucas.id, body: "Great progress — can we pull the APAC playbook into NAMER for Q2?" } });
  await db.comment.create({ data: { elementId: obj2.id, authorUserId: amelia.id, body: "Let's get a weekly read on share until we're back on track." } });

  // ---- Notifications (Amelia) ----
  await db.notification.createMany({ data: [
    { workspaceId: ws.id, userId: amelia.id, text: "Lucas Fairchild shared the Shared Services Plan with you." },
    { workspaceId: ws.id, userId: amelia.id, text: "You were assigned as owner of the Corporate KPI 'Achieve $11.5B in global revenue'." },
    { workspaceId: ws.id, userId: amelia.id, text: "Post a new progress update for 'Boost market share in NAMER' by Jan 30 2026." },
  ]});


  // ---- Integrations (§11) ----
  const integrations = [
    ["google_sheets", "Google Sheets", "connected", "automate"],
    ["salesforce", "Salesforce", "available", "automate"],
    ["jira", "Jira", "available", "automate"],
    ["excel", "Microsoft Excel", "available", "automate"],
    ["snowflake", "Snowflake", "available", "automate"],
    ["google_analytics", "Google Analytics", "requested", "custom"],
    ["hubspot", "Hubspot", "available", "custom"],
    ["powerbi", "Power BI", "available", "custom"],
    ["ms_dynamics", "Microsoft Dynamics", "available", "custom"],
  ];
  for (const [provider, name, status, category] of integrations) {
    await db.integration.create({ data: { workspaceId: ws.id, provider, name, status, category } });
  }

  // ---- Sample sent update request (§8.2) ----
  await db.updateRequest.create({
    data: {
      workspaceId: ws.id,
      title: "Quick update needed on your items",
      description: "Please refresh progress ahead of the Executive Quarterly Review.",
      requestOwnerId: amelia.id,
      dueDate: D("2026-01-30"),
      maxDaysSinceUpdate: 7,
      templateId: tmpl.id,
      elementIds: JSON.stringify([obj2.id, kpi2.id, proj1.id]),
      status: "sent",
      sentAt: D("2026-01-16"),
      deliveries: JSON.stringify([
        { channel: "in_app", recipient: "Michael Patterson", status: "delivered" },
        { channel: "email", recipient: "michael@meerkat.example", status: "simulated" },
        { channel: "teams", recipient: "Michael Patterson", status: "simulated" },
        { channel: "in_app", recipient: "Liam Johnson", status: "delivered" },
        { channel: "email", recipient: "liam@meerkat.example", status: "simulated" },
      ]),
    },
  });


  // ---- Tapestry AI context sources (§13) ----
  await db.aiContextSource.createMany({ data: [
    { workspaceId: ws.id, kind: "gdrive", ref: "strategy@meerkat.example (Google Drive)", connectedAt: D("2025-09-02") },
    { workspaceId: ws.id, kind: "onedrive", ref: "amelia@meerkat.example (OneDrive)", connectedAt: D("2025-09-02") },
    { workspaceId: ws.id, kind: "uploaded_doc", ref: "2026 Annual Report.pdf", connectedAt: D("2026-01-05") },
    { workspaceId: ws.id, kind: "website", ref: "https://markets.example.com/global-index", connectedAt: D("2025-11-20") },
  ]});

  // ---- Reports (§9) ----
  const execBlocks = [
    { type: "summary_strip", title: "At a glance" },
    { type: "ai_overview", title: "Overview" },
    { type: "health_pie", title: "Overall health" },
    { type: "key_elements", title: "Key measures & outcomes" },
  ];
  await db.report.create({ data: {
    workspaceId: ws.id, name: "Executive Quarterly Review — Q4 2025", template: "exec_quarterly",
    access: "shared", ownerUserId: amelia.id, favorite: true, blocks: JSON.stringify(execBlocks),
    aiLens: "summary", aiGeneratedAt: D("2026-01-12"),
    aiOverview: "Global revenue closed the period at $12.57B, ahead of the $11.5B target (112.9%), with APAC (+118%), EMEA (+115%) and NAMER (+102%) all exceeding regional revenue goals. Profitability is on track: EBITDA is within reach of the $3.2B target and COGS remains under control. The main watch item is NAMER market-share growth, tracking At Risk at 74% against the 60% share objective; the brand campaign is in market but share movement is slower than modeled.",
  }});
  await db.report.create({ data: {
    workspaceId: ws.id, name: "Leaders Dashboard — NAMER", template: "leaders_dashboard",
    access: "shared", ownerUserId: michael.id, favorite: false,
    blocks: JSON.stringify([{ type: "summary_strip", title: "At a glance" }, { type: "health_pie", title: "Health" }, { type: "key_elements", title: "Team goals" }]),
  }});
  await db.report.create({ data: {
    workspaceId: ws.id, name: "Focus Area Deep Dive — Accelerate Revenue Growth", template: "focus_deep_dive",
    access: "private", ownerUserId: amelia.id, favorite: false, focusAreaId: pillar1.id,
    blocks: JSON.stringify([{ type: "summary_strip", title: "At a glance" }, { type: "ai_overview", title: "Overview" }, { type: "key_elements", title: "Objectives & measures" }]),
  }});

  const counts = {
    plans: await db.plan.count(), elements: await db.strategyElement.count(),
    metrics: await db.metric.count(), users: await db.user.count(),
  };
  console.log("Seeded Meerkat Corporate:", counts);
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
