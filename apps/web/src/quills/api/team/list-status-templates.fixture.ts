import type { ListStatusTemplatesResponse } from "./list-status-templates";
export const listStatusTemplatesFixture = {
  ok: (overrides: Partial<ListStatusTemplatesResponse> = {}) =>
    ({
      ...{ templates: [], nextOffset: null },
      ...overrides,
    }) satisfies ListStatusTemplatesResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
