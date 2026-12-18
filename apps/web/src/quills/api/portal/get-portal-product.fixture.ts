import type { GetPortalProductResponse } from "./get-portal-product";
export const getPortalProductFixture = {
  ok: (overrides: Partial<GetPortalProductResponse> = {}) =>
    ({
      ...{
        name: "value",
        color: "value",
        slug: "value",
        publicBoardId: null,
        memberBoardId: null,
        collection: null,
      },
      ...overrides,
    }) satisfies GetPortalProductResponse,
  problem: (status: 403 | 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
