import type { CreateOperatorProposalResponse } from "./create-operator-proposal";
export const createOperatorProposalFixture = {
  ok: (overrides: Partial<CreateOperatorProposalResponse> = {}) =>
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
    }) satisfies CreateOperatorProposalResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
