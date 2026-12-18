import type { GetStatusSummaryResponse } from "./get-status-summary";
export const getStatusSummaryFixture = {
  ok: (overrides: Partial<GetStatusSummaryResponse> = {}) =>
    ({
      ...{
        enabled: false,
        topLevelStatus: "operational",
        groups: [],
        ungroupedComponents: [],
        activeIncidents: [],
        liveMaintenance: [],
        upcomingMaintenance: [],
        uptime90d: null,
        subscribers: { total: 0, active: 0, unsubscribed: 0, newLast7d: 0 },
        incidentsLast30d: 0,
      },
      ...overrides,
    }) satisfies GetStatusSummaryResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
