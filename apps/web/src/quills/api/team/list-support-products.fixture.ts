import type { ListSupportProductsResponse } from "./list-support-products";
export const listSupportProductsFixture = {
  ok: (overrides: Partial<ListSupportProductsResponse> = {}) =>
    ({
      ...{ products: [] },
      ...overrides,
    }) satisfies ListSupportProductsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
