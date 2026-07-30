async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function send(url: string, method: string, body?: any) {
  const init: RequestInit = { method };
  if (body !== undefined) { init.headers = { "content-type": "application/json" }; init.body = JSON.stringify(body); }
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
export const api = {
  workspace: () => get<any>("/api/workspace"),
  users: () => get<any[]>("/api/users"),
  plans: () => get<any[]>("/api/plans"),
  plan: (id: string) => get<any>(`/api/plans/${id}`),
  tree: (id: string) => get<any[]>(`/api/plans/${id}/tree`),
  element: (id: string) => get<any>(`/api/elements/${id}`),
  metrics: () => get<any[]>("/api/metrics"),
  metric: (id: string) => get<any>(`/api/metrics/${id}`),
  metricMeasures: (id: string) => get<any[]>(`/api/metrics/${id}/measures`),
  myWork: () => get<any>("/api/home/mywork"),
  feed: () => get<any>("/api/home/feed"),
  strategyModel: () => get<any>("/api/strategy-model"),
  elementTypes: () => get<any[]>("/api/element-types"),
  updateTemplates: () => get<any[]>("/api/update-templates"),
  roles: () => get<any[]>("/api/roles"),
  postUpdate: (id: string, body: any) => send(`/api/elements/${id}/updates`, "POST", body),
  createAssignment: (id: string, body: any) => send(`/api/elements/${id}/target-assignments`, "POST", body),
  deleteAssignment: (id: string) => send(`/api/target-assignments/${id}`, "DELETE"),
  updateRequests: () => get<any[]>("/api/update-requests"),
  createRequest: (body: any) => send("/api/update-requests", "POST", body),
  sendRequest: (id: string) => send(`/api/update-requests/${id}/send`, "POST"),
  integrations: () => get<any[]>("/api/integrations"),
  connectIntegration: (id: string) => send(`/api/integrations/${id}/connect`, "POST"),
  ingest: (body: any) => send("/api/integrations/ingest", "POST", body),
  importCsv: (body: any) => send("/api/integrations/import-csv", "POST", body),
  reports: () => get<any[]>("/api/reports"),
  report: (id: string) => get<any>(`/api/reports/${id}`),
  createReport: (body: any) => send("/api/reports", "POST", body),
  patchReport: (id: string, body: any) => send(`/api/reports/${id}`, "PATCH", body),
  generateOverview: (id: string, body: any) => send(`/api/reports/${id}/generate-overview`, "POST", body),
  intelligence: () => get<any>("/api/insights/intelligence"),
  alignmentData: () => get<any[]>("/api/insights/alignment"),
  aiSources: () => get<any[]>("/api/ai/sources"),
  recalcMetric: (id: string) => send(`/api/metrics/${id}/recalc`, "POST"),
  metricTree: (id: string) => get<any>(`/api/metrics/${id}/tree`),
  admin: () => get<any>("/api/admin"),
  patchWorkspace: (body: any) => send("/api/workspace", "PATCH", body),
  createCustomField: (body: any) => send("/api/custom-fields", "POST", body),
  deleteCustomField: (id: string) => send(`/api/custom-fields/${id}`, "DELETE"),
};
