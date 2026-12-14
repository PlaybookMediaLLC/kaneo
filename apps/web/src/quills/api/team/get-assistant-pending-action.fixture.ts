import type { GetAssistantPendingActionResponse } from "./get-assistant-pending-action";
export const getAssistantPendingActionFixture = {
  ok: (overrides: Partial<GetAssistantPendingActionResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        toolName: "value",
        summary: "value",
        previewDiff: null,
        procedureId: null,
        originRole: "value",
        status: "proposed",
        conversationId: null,
        ticketId: null,
        requestedById: null,
        decidedById: null,
        error: null,
        proposedAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-01-01T00:00:00.000Z",
        decidedAt: null,
        executedAt: null,
      },
      ...overrides,
    }) satisfies GetAssistantPendingActionResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
