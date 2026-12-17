import type { GetPublicHelpCenterScriptResponse } from "./get-public-help-center-script";
export const getPublicHelpCenterScriptFixture = {
  ok: (overrides: Partial<GetPublicHelpCenterScriptResponse> = {}) =>
    ({
      ...{ script: null },
      ...overrides,
    }) satisfies GetPublicHelpCenterScriptResponse,
  problem: (status: 404) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
