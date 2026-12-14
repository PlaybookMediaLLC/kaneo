import type { GetOperatorOverviewResponse } from "./get-operator-overview";
export const getOperatorOverviewFixture = {
  ok: (overrides: Partial<GetOperatorOverviewResponse> = {}) =>
    ({
      ...{
        windowDays: 0,
        summary: {
          conversations: 0,
          aiInvolvements: 0,
          escalations: 0,
          escalationRate: 0,
          averageQaScore: null,
          flaggedQaCount: 0,
          failedQaCount: 0,
          pendingFeedbackSignals: 0,
          pendingKnowledgeSuggestions: 0,
          pendingProposals: 0,
        },
        buckets: [],
        spikes: [],
        priorities: [],
      },
      ...overrides,
    }) satisfies GetOperatorOverviewResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
