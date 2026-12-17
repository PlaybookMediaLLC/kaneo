import type { GetCopilotUsageMetricsResponse } from "./get-copilot-usage-metrics";
export const getCopilotUsageMetricsFixture = {
  ok: (overrides: Partial<GetCopilotUsageMetricsResponse> = {}) =>
    ({
      ...{
        calls: [],
        events: {
          answer_inserted: 0,
          transform_inserted: 0,
          summary_inserted: 0,
          feedback: 0,
        },
        actions: {
          proposed: 0,
          approved: 0,
          rejected: 0,
          expired: 0,
          executed: 0,
          failed: 0,
        },
      },
      ...overrides,
    }) satisfies GetCopilotUsageMetricsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
