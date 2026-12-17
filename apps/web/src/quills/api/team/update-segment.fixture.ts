import type { UpdateSegmentResponse } from "./update-segment";
export const updateSegmentFixture = {
  ok: (overrides: Partial<UpdateSegmentResponse> = {}) =>
    ({
      ...{
        id: "segment_test_1",
        name: "value",
        slug: "value",
        description: null,
        type: "dynamic",
        color: "#6b7280",
        rules: null,
        evaluationInterval: "15m",
        lastEvaluatedAt: "2026-01-01T00:00:00.000Z",
        nextEvaluationAt: "2026-01-01T00:00:00.000Z",
        evaluationStatus: "ok",
        evaluationError: null,
        lastMemberCount: null,
        memberCount: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies UpdateSegmentResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
