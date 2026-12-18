import type { ApplyMacroResponse } from "./apply-macro";
export const applyMacroFixture = {
  ok: (overrides: Partial<ApplyMacroResponse> = {}) =>
    ({
      ...{ body: "value", applied: [] },
      ...overrides,
    }) satisfies ApplyMacroResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
