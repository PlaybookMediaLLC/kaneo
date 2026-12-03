import type { ListVerifiedReleasesResponse } from "./list-verified-releases";
export const listVerifiedReleasesFixture = {
  ok: (overrides: Partial<ListVerifiedReleasesResponse> = {}) =>
    ({
      ...{ items: [], summary: { total: 0, draft: 0, shipped: 0 } },
      ...overrides,
    }) satisfies ListVerifiedReleasesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
