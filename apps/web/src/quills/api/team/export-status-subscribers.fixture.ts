import type { ExportStatusSubscribersResponse } from "./export-status-subscribers";
export const exportStatusSubscribersFixture = {
  ok: (overrides: Partial<ExportStatusSubscribersResponse> = {}) =>
    ({
      ...{ subscribers: [] },
      ...overrides,
    }) satisfies ExportStatusSubscribersResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
