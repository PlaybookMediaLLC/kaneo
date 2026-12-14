import type { DiffAssistantReleaseResponse } from "./diff-assistant-release";
export const diffAssistantReleaseFixture = {
  ok: (overrides: Partial<DiffAssistantReleaseResponse> = {}) =>
    ({
      ...{
        releaseId: "release_id_test_1",
        baseReleaseId: null,
        skills: { added: [], removed: [], changed: [], labels: {} },
        guidanceRules: { added: [], removed: [], changed: [], labels: {} },
        declineTopics: { added: [], removed: [], changed: [], labels: {} },
        channelConfigs: { added: [], removed: [], changed: [], labels: {} },
        assistantSettings: { added: [], removed: [], changed: [], labels: {} },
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
