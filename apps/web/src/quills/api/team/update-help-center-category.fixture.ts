import type { UpdateHelpCenterCategoryResponse } from "./update-help-center-category";
export const updateHelpCenterCategoryFixture = {
  ok: (overrides: Partial<UpdateHelpCenterCategoryResponse> = {}) =>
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
    }) satisfies UpdateHelpCenterCategoryResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
