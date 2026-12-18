import type { UpdateAssistantBudgetResponse } from "./update-assistant-budget";
export const updateAssistantBudgetFixture = {
  ok: (overrides: Partial<UpdateAssistantBudgetResponse> = {}) =>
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
      },
      ...overrides,
    }) satisfies UpdateAssistantBudgetResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
