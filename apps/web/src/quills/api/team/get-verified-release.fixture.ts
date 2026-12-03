import type { GetVerifiedReleaseResponse } from "./get-verified-release";
export const getVerifiedReleaseFixture = {
  ok: (overrides: Partial<GetVerifiedReleaseResponse> = {}) =>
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
        changelog: null,
        posts: [],
        tickets: [],
        tasks: [],
        hiddenTaskCount: 0,
        pendingRequesterCount: 0,
        notifiedCount: 0,
      },
      ...overrides,
    }) satisfies GetVerifiedReleaseResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
