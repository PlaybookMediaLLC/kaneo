import type { GetQuinnPerformanceResponse } from "./get-quinn-performance";
export const getQuinnPerformanceFixture = {
  ok: (overrides: Partial<GetQuinnPerformanceResponse> = {}) =>
    ({
      ...{
        involvements: 0,
        byStatus: {
          active: 0,
          handed_off: 0,
          resolved_confirmed: 0,
          resolved_assumed: 0,
          abandoned: 0,
        },
        resolutionRate: 0,
        confirmedResolutions: 0,
        assumedResolutions: 0,
        reopenedAfterResolution: 0,
        confirmedResolutionRate: 0,
        assumedResolutionRate: 0,
        succeededToolCalls: 0,
      },
      ...overrides,
    }) satisfies GetQuinnPerformanceResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
