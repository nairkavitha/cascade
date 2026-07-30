# Cascade (clone) — strategy-execution platform

A working **Phase 0 + Phase 1 vertical slice** rebuilt from `Cascade_Blueprint_v2.docx`.
It runs locally on your machine: a real backend, a SQLite database seeded with the
"Meerkat Corporate" demo org, and an interactive React UI with the cascade Planner,
rollup/RAG engine, metrics, and the KPI/objective detail slide-over.

## Quick start

```bash
npm install        # installs both workspaces (server + web)
npm run setup      # creates the SQLite DB and seeds Meerkat Corporate data
npm run dev        # starts API (:3001) and web app (:5173) together
```

Then open **http://localhost:5173**. The logged-in persona is Amelia Hawthorne (CEO).

To reset the data at any time, re-run `npm run setup`.

**No-install preview:** open `cascade-preview.html` in any browser for a static, read-only
visual tour (real seeded data inlined, no server). The local app above is the functional build.

## Tech stack

| Layer      | Choice                                                        |
|------------|---------------------------------------------------------------|
| Frontend   | React + TypeScript, Vite, Tailwind CSS, React Flow, Recharts, TanStack Query, Zustand |
| Backend    | Node + Fastify (TypeScript, ESM)                              |
| Database   | SQLite via Prisma (Postgres-ready — change one line in `server/prisma/schema.prisma`) |
| Auth       | Stubbed (CEO persona); RBAC shape preserved for a real provider later |

Deviations from blueprint §20 (SQLite instead of Postgres; stubbed instead of hosted
auth) are deliberate, so the app runs with zero external setup. Both are reversible.

## What's built (this slice)

- **Global shell** (§3): dark-indigo hover-expand nav rail, top bar, cycle chip, RAG status system.
- **Plans & teams** (§5): plan carousel + table; individual plan page with Vision/Mission/Values.
- **Planner tree** (§5.3, the core): nested Pillar → Objective → KPI → Project/Action/Deliverable,
  with per-row RAG, progress bar, KPI `actual / target`, and **cross-plan cascaded rows**
  ("Align to Objective", link chip to the child plan). Untracked deliverables show "Add tracking".
- **Rollup / RAG engine** (§18): KPI % = actual ÷ target (with `lower_better` inversion);
  objectives take their latest posted update's %; containers roll up as a weighted average;
  configurable RAG bands.
- **KPI/Objective detail slide-over** (§6): trend chart, %, RAG, Details / Updates tabs,
  Contributes-to and comments.
- **Post-update loop** (§8, Phase 2): template-driven "Post an update" modal with AI-suggestion
  stubs; posting writes a dated snapshot that recomputes %, RAG and the trend chart and pushes
  cards into the Home feeds. (KPIs stay metric-driven by design; updates drive objectives/work items.)
- **Target-assignment UI** (§15, Phase 2): on any KPI, add/remove per-role or per-employee
  targets with weights — your AOP steps 3–4, the NEW layer, now fully editable.
- **Request-updates workflow** (§8.2, Phase 2): 'New request' with scope (a plan), due date,
  staleness threshold and template; sending chases only owners whose data is stale, creates
  in-app notifications, and logs email/Teams delivery (email/Teams simulated). See the Requests tab.
- **Integrations ingest** (§11, Phase 2): connector list (Connected/Available/Request) plus a
  live generic connected-metric ingest endpoint and a CSV series importer — pushing an actual
  updates the metric and any bound KPI recomputes automatically. See the Integrations tab.
- **Reports** (§9, Phase 3): report list with tabs and create-from-template (Executive Quarterly
  Review, Leaders Dashboard, Focus Area Deep Dive, scratch); report view with a summary strip,
  an AI overview with lenses (Summary / Wins & challenges / Key risks / Custom) + thumbs, an
  Overall Health pie, and key-elements that deep-link to the detail panel; a light block editor
  (add / remove / reorder). AI narrative is generated from real data as a labelled stub.
- **Insights → Intelligence** (§10, Phase 3): heuristic signal surface (risks, opportunities)
  derived from live data and AI-framed; the Alignment map now shows per-plan alignment score,
  objective and risk counts.
- **Tapestry AI** (§13, Phase 3): context-sources screen (Google Drive, OneDrive, uploaded doc,
  website) and a capability map. Context is modelled; generation is stubbed pending an API key.
- **Timeline / Gantt** (§5.3, Phase 4): the Plan page Timeline tab plots every dated element as a
  bar across the cycle, coloured by RAG with a progress fill; click to open detail.
- **Calculated-metric formula engine** (§7/§18, Phase 4): a safe arithmetic evaluator over
  `[Metric]` references (e.g. Total Revenue = NAMER + EMEA + APAC). Recalculate on demand, view the
  Metric Tree of dependencies, and dependents auto-recompute when a source metric is ingested.
- **Administration** (§12, Phase 4): Users & role-holders, Time horizons, Custom fields
  (functional add/remove), and Workspace settings (editable name/timezone); Bulk tools &
  Scheduled update are scaffolded entry points.
- **Metrics** (§7): library with Manual/Connected/Calculated types, metric detail with
  history chart and the "Measures using this metric" tab (many-to-many across plans).
- **Home** (§4): Overview (recent updates + notifications) and My work (on-track summary + grouped register).
- **Insights → Alignment** (§10) and **Strategy model** (§12.1): React Flow graphs of the
  plan cascade and the element-type parent→child map, with per-type counts.

## What's deferred (later phases, per blueprint)

Real LLM-backed Tapestry AI (§13 — currently stubbed with real-data narratives; needs an API key),
real third-party connector sync (OAuth), a full drag-and-drop report builder, functional Bulk tools /
Scheduled update, and the Goal hub screen. Everything else in the blueprint is implemented. The data model (`schema.prisma`)
already includes the tables these will use.

## Notable design decision — your AOP role layer (§15)

Cascade natively has only Owner + target-on-KPI. Your process needs role holders and
per-employee targets, so the schema adds `Role`, `RoleAssignment`, and
`KpiTargetAssignment` (KPI × role/employee × target × weight). You can see these on the
"Lift conversion rate to 25%" KPI's detail panel under **Target assignments**.

## Layout

```
server/   Fastify API + Prisma schema + seed + rollup engine
web/      React app (pages, components, detail panel, graphs)
```
