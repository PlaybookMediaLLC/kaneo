import type { GetQaMetricsResponse } from "./get-qa-metrics";
export const getQaMetricsFixture = {
  ok: (overrides: Partial<GetQaMetricsResponse> = {}) =>
    ({
      ...{
        totalEvaluations: 0,
        passRate: 0,
        averageScore: 0,
        flaggedCount: 0,
        byChannel: [],
        byCriterion: [],
      },
      ...overrides,
    }) satisfies GetQaMetricsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
