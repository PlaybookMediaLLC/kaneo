import type { RefreshConnectorResponse } from "./refresh-connector";
export const refreshConnectorFixture = {
  ok: (overrides: Partial<RefreshConnectorResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        slug: "value",
        url: "value",
        authMode: "none",
        status: "connected",
        toolCount: 0,
        lastError: null,
        updatedAt: null,
        hasSecret: false,
        enabled: false,
        assignments: { agent: false, copilot: false },
        toolPolicies: {
          groupDefaults: { read: "always", write: "always" },
          tools: [],
        },
        tools: [],
        lastSyncedAt: null,
        lastCallAt: null,
        lastErrorAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies RefreshConnectorResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
