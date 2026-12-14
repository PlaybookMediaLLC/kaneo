import type { DiffAssistantReleaseResponse } from "./diff-assistant-release";
export const diffAssistantReleaseFixture = {
  ok: (overrides: Partial<DiffAssistantReleaseResponse> = {}) =>
    ({
      ...{
        releaseId: "release_id_test_1",
        baseReleaseId: null,
        skills: { added: [], removed: [], changed: [] },
        guidanceRules: { added: [], removed: [], changed: [] },
        declineTopics: { added: [], removed: [], changed: [] },
        channelConfigs: { added: [], removed: [], changed: [] },
        assistantSettings: { added: [], removed: [], changed: [] },
        hasChanges: false,
        beforeDigest: "value",
        afterDigest: "value",
      },
      ...overrides,
    }) satisfies DiffAssistantReleaseResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
