import type { DeleteQaScorecardResponse } from "./delete-qa-scorecard";
export const deleteQaScorecardFixture = {
  ok: (overrides: Partial<DeleteQaScorecardResponse> = {}) =>
    ({
      ...{ id: "id_test_1" },
      ...overrides,
    }) satisfies DeleteQaScorecardResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
