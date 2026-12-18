import type { UpdateSkillResponse } from "./update-skill";
export const updateSkillFixture = {
  ok: (overrides: Partial<UpdateSkillResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        name: "value",
        whenToUse: "value",
        instructions: "value",
        assignments: { agent: false, copilot: false },
        allowedTools: [],
        enabled: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      ...overrides,
    }) satisfies UpdateSkillResponse,
  problem: (status: 401 | 403 | 404 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
