import type { DeleteSkillResponse } from "./delete-skill";
export const deleteSkillFixture = {
  ok: (overrides: Partial<DeleteSkillResponse> = {}) =>
    ({ ...{ id: "id_test_1" }, ...overrides }) satisfies DeleteSkillResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
