import type { TriggerMailboxSyncResponse } from "./trigger-mailbox-sync";
export const triggerMailboxSyncFixture = {
  ok: (overrides: Partial<TriggerMailboxSyncResponse> = {}) =>
    ({
      ...{ status: "queued", ingested: 0 },
      ...overrides,
    }) satisfies TriggerMailboxSyncResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
