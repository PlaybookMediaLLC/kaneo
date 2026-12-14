import type { ListMacrosResponse } from "./list-macros";
export const listMacrosFixture = {
  ok: (overrides: Partial<ListMacrosResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListMacrosResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
