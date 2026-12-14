import type { ArchiveSlaPolicyResponse } from "./archive-sla-policy";
export const archiveSlaPolicyFixture = {
  ok: (overrides: Partial<ArchiveSlaPolicyResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        firstResponseTargetSecs: null,
        nextResponseTargetSecs: null,
        timeToCloseTargetSecs: null,
        timeToResolveTargetSecs: null,
        pauseOnSnooze: false,
        pauseOnPending: false,
        officeHoursScheduleId: null,
        archivedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        usedByWorkflows: [],
      },
      ...overrides,
    }) satisfies ArchiveSlaPolicyResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
