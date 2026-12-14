import type { UpdateStatusSettingsResponse } from "./update-status-settings";
export const updateStatusSettingsFixture = {
  ok: (overrides: Partial<UpdateStatusSettingsResponse> = {}) =>
    ({
      ...{
        enabled: false,
        audience: "public",
        allowedSegmentIds: [],
        emailsDisabled: false,
        pageDescription: null,
      },
      ...overrides,
    }) satisfies UpdateStatusSettingsResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
