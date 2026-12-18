import type { ListSkillsResponse } from "./list-skills";
export const listSkillsFixture = {
  ok: (overrides: Partial<ListSkillsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListSkillsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
