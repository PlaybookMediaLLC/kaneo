import type { RequestEmbeddingBackfillResponse } from "./request-embedding-backfill";
export const requestEmbeddingBackfillFixture = {
  ok: (overrides: Partial<RequestEmbeddingBackfillResponse> = {}) =>
    ({
      ...{ requested: true },
      ...overrides,
    }) satisfies RequestEmbeddingBackfillResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
