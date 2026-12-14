import type { RestoreHelpCenterCategoryResponse } from "./restore-help-center-category";
export const restoreHelpCenterCategoryFixture = {
  ok: (overrides: Partial<RestoreHelpCenterCategoryResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        urlId: 0,
        parentId: null,
        slug: "value",
        name: "value",
        description: null,
        icon: null,
        isPublic: false,
        segmentIds: [],
        position: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
      },
      ...overrides,
    }) satisfies RestoreHelpCenterCategoryResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
