import type { UpdateSetupStateResponse } from "./update-setup-state";
export const updateSetupStateFixture = {
  ok: (overrides: Partial<UpdateSetupStateResponse> = {}) =>
    ({
      ...{ preset: "solo_founder", completedSteps: [], dismissed: false },
      ...overrides,
    }) satisfies UpdateSetupStateResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
