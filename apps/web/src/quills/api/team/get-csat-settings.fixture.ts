import type { GetCsatSettingsResponse } from "./get-csat-settings";
export const getCsatSettingsFixture = {
  ok: (overrides: Partial<GetCsatSettingsResponse> = {}) =>
    ({
      enabled: true,
      samplingRate: 100,
      cooldownDays: 14,
      delayMinutes: 15,
      excludeTrivialUnderMessages: 2,
      lowScoreThreshold: 2,
      autoCreateFollowUpOnLow: true,
      ...overrides,
    }) satisfies GetCsatSettingsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
