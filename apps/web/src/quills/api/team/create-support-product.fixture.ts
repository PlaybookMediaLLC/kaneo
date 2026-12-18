import type { CreateSupportProductResponse } from "./create-support-product";
export const createSupportProductFixture = {
  ok: (overrides: Partial<CreateSupportProductResponse> = {}) =>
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
    }) satisfies CreateSupportProductResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
