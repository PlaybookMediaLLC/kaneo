import type { ListMailboxesResponse } from "./list-mailboxes";
export const listMailboxesFixture = {
  ok: (overrides: Partial<ListMailboxesResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListMailboxesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
