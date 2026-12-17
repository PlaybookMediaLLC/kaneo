import type { GetQuinnToolMetricsResponse } from "./get-quinn-tool-metrics";
export const getQuinnToolMetricsFixture = {
  ok: (overrides: Partial<GetQuinnToolMetricsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies GetQuinnToolMetricsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
