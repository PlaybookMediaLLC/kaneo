import type { UpdateWorkItemLinkResponse } from "./update-work-item-link";
export const updateWorkItemLinkFixture = {
  ok: (overrides: Partial<UpdateWorkItemLinkResponse> = {}) =>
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
        stateChanged: false,
      },
      ...overrides,
    }) satisfies UpdateWorkItemLinkResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
