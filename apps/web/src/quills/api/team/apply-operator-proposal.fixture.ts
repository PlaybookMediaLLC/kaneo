import type { ApplyOperatorProposalResponse } from "./apply-operator-proposal";
export const applyOperatorProposalFixture = {
  ok: (overrides: Partial<ApplyOperatorProposalResponse> = {}) =>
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
    }) satisfies ApplyOperatorProposalResponse,
  problem: (status: 400 | 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
