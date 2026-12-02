import type { ApplyWorkspacePresetResponse } from "./apply-workspace-preset";
export const applyWorkspacePresetFixture = {
  ok: (overrides: Partial<ApplyWorkspacePresetResponse> = {}) =>
    ({
      ...{
        preset: "solo_founder",
        modules: {
          feedback: false,
          roadmap: false,
          changelog: false,
          helpCenter: false,
          supportInbox: false,
          supportTickets: false,
          statusPage: false,
          surveys: false,
          ai: false,
        },
      },
      ...overrides,
    }) satisfies ApplyWorkspacePresetResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
