import type { PreviewWorkflowResponse } from "./preview-workflow";
export const previewWorkflowFixture = {
  ok: (overrides: Partial<PreviewWorkflowResponse> = {}) =>
    ({
      ...{ status: "completed", actions: [] },
      ...overrides,
    }) satisfies PreviewWorkflowResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
