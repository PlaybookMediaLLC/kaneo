import type { UpdateSupportProductResponse } from "./update-support-product";
export const updateSupportProductFixture = {
  ok: (overrides: Partial<UpdateSupportProductResponse> = {}) =>
    ({
      ...{
        name: "value",
        color: "value",
        teamId: null,
        brandId: null,
        helpCategoryId: null,
        id: "support_product_01m8rxv9wze05sk3nqtd18s18g",
        slug: "value",
        active: false,
        publicBoardId: null,
        memberBoardId: null,
      },
      ...overrides,
    }) satisfies UpdateSupportProductResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
