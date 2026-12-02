import type { CreateWorkItemLinkResponse } from "./create-work-item-link";
export const createWorkItemLinkFixture = {
  ok: (overrides: Partial<CreateWorkItemLinkResponse> = {}) =>
    ({
      ...{
        link: {
          id: "id_test_1",
          sourceType: "post",
          sourceId: "source_id_test_1",
          targetType: "post",
          targetId: "target_id_test_1",
          relation: "implements",
          externalState: null,
          externalStateName: null,
          targetIsFinal: null,
          targetColumnId: null,
          syncMode: "none",
          lastSyncedRevision: null,
          lastSyncedVersion: null,
          syncedAt: null,
          createdBy: null,
          actorType: "user",
          metadata: {},
          createdAt: "value",
          updatedAt: "value",
        },
        created: false,
      },
      ...overrides,
    }) satisfies CreateWorkItemLinkResponse,
  problem: (status: 400 | 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
