import type { GetStatusSettingsResponse } from "./get-status-settings";
export const getStatusSettingsFixture = {
  ok: (overrides: Partial<GetStatusSettingsResponse> = {}) =>
    ({
      ...{
        enabled: false,
        audience: "public",
        allowedSegmentIds: [],
        emailsDisabled: false,
        pageDescription: null,
      },
      ...overrides,
    }) satisfies GetStatusSettingsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
