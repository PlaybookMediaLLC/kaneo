import type { CreateSkillResponse } from "./create-skill";
export const createSkillFixture = {
  ok: (overrides: Partial<CreateSkillResponse> = {}) =>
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
    }) satisfies CreateSkillResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
