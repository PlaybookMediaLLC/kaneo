import type { CreateQaScorecardResponse } from "./create-qa-scorecard";
export const createQaScorecardFixture = {
  ok: (overrides: Partial<CreateQaScorecardResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        description: null,
        channels: [],
        criteria: [],
        passThreshold: 0,
        autoGrade: false,
        enabled: false,
        createdByPrincipalId: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies CreateQaScorecardResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
