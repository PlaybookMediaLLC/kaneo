import type { RefreshWebSourceResponse } from "./refresh-web-source";
export const refreshWebSourceFixture = {
  ok: (overrides: Partial<RefreshWebSourceResponse> = {}) =>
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
    }) satisfies RefreshWebSourceResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
