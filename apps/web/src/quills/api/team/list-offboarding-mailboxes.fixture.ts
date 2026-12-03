import type { ListOffboardingMailboxesResponse } from "./list-offboarding-mailboxes";
export const listOffboardingMailboxesFixture = {
  ok: (overrides: Partial<ListOffboardingMailboxesResponse> = {}) =>
    ({
      ...{ items: [] },
      ...overrides,
    }) satisfies ListOffboardingMailboxesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
