import type { ListAssistantReleasesResponse } from "./list-assistant-releases";
export const listAssistantReleasesFixture = {
  ok: (overrides: Partial<ListAssistantReleasesResponse> = {}) =>
    ({
      ...{ items: [], liveReleaseId: null, canaryReleaseId: null },
      ...overrides,
    }) satisfies ListAssistantReleasesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
