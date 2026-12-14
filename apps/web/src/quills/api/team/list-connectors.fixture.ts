import type { ListConnectorsResponse } from "./list-connectors";
export const listConnectorsFixture = {
  ok: (overrides: Partial<ListConnectorsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListConnectorsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
