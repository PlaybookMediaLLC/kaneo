import type { GetStatusUptimeResponse } from "./get-status-uptime";
export const getStatusUptimeFixture = {
  ok: (overrides: Partial<GetStatusUptimeResponse> = {}) =>
    ({ ...{ series: [] }, ...overrides }) satisfies GetStatusUptimeResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
