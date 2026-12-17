import type { GetWorkspaceContextResponse } from "./get-workspace-context";
export const getWorkspaceContextFixture = {
  ok: (overrides: Partial<GetWorkspaceContextResponse> = {}) =>
    ({
      ...{
        workspace: { id: "id_test_1", name: "value", slug: "value" },
        actor: {
          principalId: "principal_id_test_1",
          userId: "user_id_test_1",
          workspaceId: "workspace_id_test_1",
        },
      },
      ...overrides,
    }) satisfies GetWorkspaceContextResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
