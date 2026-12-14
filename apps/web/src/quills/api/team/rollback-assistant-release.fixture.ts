import type { RollbackAssistantReleaseResponse } from "./rollback-assistant-release";
export const rollbackAssistantReleaseFixture = {
  ok: (overrides: Partial<RollbackAssistantReleaseResponse> = {}) =>
    ({
      ...{
        rolledBackIds: [],
        restoredRelease: {
          id: "id_test_1",
          version: 0,
          name: "value",
          notes: null,
          status: "draft",
          rolloutPercent: 0,
          snapshotDigest: "value",
          evalRunId: null,
          parentReleaseId: null,
          createdByPrincipalId: null,
          publishedByPrincipalId: null,
          publishedAt: null,
          rolledBackAt: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          snapshotSummary: {
            schemaVersion: 0,
            skillCount: 0,
            guidanceRuleCount: 0,
            declineTopicCount: 0,
            channelCount: 0,
            skills: [],
            guidanceRules: [],
            declineTopics: [],
            channels: [],
          },
        },
      },
      ...overrides,
    }) satisfies RollbackAssistantReleaseResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
