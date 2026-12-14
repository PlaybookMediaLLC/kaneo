import type { CreateStatusIncidentResponse } from "./create-status-incident";
export const createStatusIncidentFixture = {
  ok: (overrides: Partial<CreateStatusIncidentResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        kind: "incident",
        title: "value",
        status: "investigating",
        impact: "none",
        impactOverride: false,
        scheduledStartAt: null,
        scheduledEndAt: null,
        autoStart: false,
        autoComplete: false,
        startedAt: "2026-01-01T00:00:00.000Z",
        resolvedAt: null,
        backfilled: false,
        notifiedAt: null,
        notifySubscribers: false,
        detailsEditedAt: null,
        createdBy: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        affectedComponents: [],
        updates: [],
      },
      ...overrides,
    }) satisfies CreateStatusIncidentResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
