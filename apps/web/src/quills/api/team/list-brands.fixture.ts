import type { ListBrandsResponse } from "./list-brands";
export const listBrandsFixture = {
  ok: (overrides: Partial<ListBrandsResponse> = {}) =>
    ({ ...{ brands: [] }, ...overrides }) satisfies ListBrandsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
