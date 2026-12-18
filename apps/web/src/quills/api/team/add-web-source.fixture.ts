import type { AddWebSourceResponse } from "./add-web-source";
export const addWebSourceFixture = {
  ok: (overrides: Partial<AddWebSourceResponse> = {}) =>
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
    }) satisfies AddWebSourceResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
