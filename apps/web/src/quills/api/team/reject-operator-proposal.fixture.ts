import type { RejectOperatorProposalResponse } from "./reject-operator-proposal";
export const rejectOperatorProposalFixture = {
  ok: (overrides: Partial<RejectOperatorProposalResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        threadId: null,
        targetId: null,
        targetType: "kb_article",
        action: "create",
        title: "value",
        rationale: "value",
        diffAfter: {},
        diffBefore: null,
        diff: { entries: [], changedFields: [], hasChanges: false },
        evidenceRefs: [],
        status: "pending",
        proposedByPrincipalId: null,
        reviewedByPrincipalId: null,
        reviewNote: null,
        reviewedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies RejectOperatorProposalResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
