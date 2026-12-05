import type { ApproveVerifiedReleaseResponse } from "./approve-verified-release";
export const approveVerifiedReleaseFixture = {
  ok: (overrides: Partial<ApproveVerifiedReleaseResponse> = {}) =>
    ({
      ...{
        release: {
          id: "id_test_1",
          version: "value",
          title: "value",
          source: "github_release",
          externalUrl: null,
          commitSha: null,
          taskIds: [],
          postIds: [],
          ticketIds: [],
          changelogEntryId: null,
          status: "draft",
          verifiedAt: "2026-01-01T00:00:00.000Z",
          approvedAt: null,
          shippedAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        shippedPostCount: 0,
        closedTicketCount: 0,
        notifiedCount: 0,
        changelogPublishedNow: false,
      },
      ...overrides,
    }) satisfies ApproveVerifiedReleaseResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
