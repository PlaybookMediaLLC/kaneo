import type { SetCsatSettingsResponse } from "./set-csat-settings";
export const setCsatSettingsFixture = {
  ok: (overrides: Partial<SetCsatSettingsResponse> = {}) =>
    ({
      enabled: true,
      samplingRate: 100,
      cooldownDays: 14,
      delayMinutes: 15,
      excludeTrivialUnderMessages: 2,
      lowScoreThreshold: 2,
      autoCreateFollowUpOnLow: true,
      ...overrides,
    }) satisfies SetCsatSettingsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
