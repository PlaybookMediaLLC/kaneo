import type { CreateStatusTemplateResponse } from "./create-status-template";
export const createStatusTemplateFixture = {
  ok: (overrides: Partial<CreateStatusTemplateResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        title: "value",
        body: "value",
        impact: "none",
        componentIds: [],
        usageCount: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies CreateStatusTemplateResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
