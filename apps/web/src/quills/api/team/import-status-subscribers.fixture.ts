import type { ImportStatusSubscribersResponse } from "./import-status-subscribers";
export const importStatusSubscribersFixture = {
  ok: (overrides: Partial<ImportStatusSubscribersResponse> = {}) =>
    ({
      ...{ imported: 0, skipped: 0, optedOut: 0, total: 0 },
      ...overrides,
    }) satisfies ImportStatusSubscribersResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
