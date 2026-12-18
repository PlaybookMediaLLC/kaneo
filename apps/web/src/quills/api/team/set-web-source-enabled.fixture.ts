import type { SetWebSourceEnabledResponse } from "./set-web-source-enabled";
export const setWebSourceEnabledFixture = {
  ok: (overrides: Partial<SetWebSourceEnabledResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        url: "value",
        title: "value",
        enabled: false,
        status: "pending",
        characters: 0,
        fetchedAt: "2026-01-01T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies SetWebSourceEnabledResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
