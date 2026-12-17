import type { GetCsatReportResponse } from "./get-csat-report";
export const getCsatReportFixture = {
  ok: (overrides: Partial<GetCsatReportResponse> = {}) =>
    ({
      ...{
        summary: {
          ratings: 0,
          average: null,
          positiveRate: null,
          negativeRate: null,
          requested: 0,
          responseRate: null,
        },
        distribution: [],
        byAgent: [],
        byTeam: [],
        byChannel: [],
        byTag: [],
        truncated: false,
        weekly: [],
      },
      ...overrides,
    }) satisfies GetCsatReportResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
