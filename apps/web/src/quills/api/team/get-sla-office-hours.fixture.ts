import type { GetSlaOfficeHoursResponse } from "./get-sla-office-hours";
export const getSlaOfficeHoursFixture = {
  ok: (overrides: Partial<GetSlaOfficeHoursResponse> = {}) =>
    ({
      ...{ officeHoursEnabled: false },
      ...overrides,
    }) satisfies GetSlaOfficeHoursResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
