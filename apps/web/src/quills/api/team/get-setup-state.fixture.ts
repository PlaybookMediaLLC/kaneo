import type { GetSetupStateResponse } from "./get-setup-state";
export const getSetupStateFixture = {
  ok: (overrides: Partial<GetSetupStateResponse> = {}) =>
    ({
      ...{
        preset: null,
        completedSteps: [],
        dismissed: false,
        modules: {
          feedback: true,
          roadmap: true,
          changelog: true,
          helpCenter: true,
          supportInbox: true,
          supportTickets: true,
          statusPage: true,
          surveys: true,
          ai: true,
        },
        readiness: {
          inboundEmailConnected: false,
          sendingDomainVerified: false,
          widgetInstalled: false,
          firstArticlePublished: false,
        },
      },
      ...overrides,
    }) satisfies GetSetupStateResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
