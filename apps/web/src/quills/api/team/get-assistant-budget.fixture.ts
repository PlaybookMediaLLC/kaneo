import type { GetAssistantBudgetResponse } from "./get-assistant-budget";
export const getAssistantBudgetFixture = {
  ok: (overrides: Partial<GetAssistantBudgetResponse> = {}) =>
    ({
      ...{
        config: {
          dailyCapUsd: null,
          monthlyCapUsd: null,
          monthlyTokenCap: null,
          alertThresholdPercent: 80,
          degradeBehavior: "pause" as const,
          cheaperModel: null,
        },
        usage: {
          dailySpendUsd: 0,
          monthlySpendUsd: 0,
          monthlyTokens: 0,
          projectedMonthlySpendUsd: 0,
          usagePercent: 0,
          alertTriggered: false,
          degradedMode: "normal",
          reason: null,
          byStep: [],
          topConversations: [],
        },
        provider: {
          hasCustomKey: false,
          providerName: null,
          baseUrl: null,
          chatModel: null,
          embeddingModel: null,
        },
      },
      ...overrides,
    }) satisfies GetAssistantBudgetResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
