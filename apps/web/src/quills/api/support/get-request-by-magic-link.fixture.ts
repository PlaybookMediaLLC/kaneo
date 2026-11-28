import type { GetRequestByMagicLinkResponse } from "./get-request-by-magic-link";
export const getRequestByMagicLinkFixture = {
  ok: (overrides: Partial<GetRequestByMagicLinkResponse> = {}) =>
    ({
      ...{
        workspaceName: "value",
        conversation: {
          id: "id_test_1",
          subject: null,
          status: "open",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: null,
        },
        messages: [],
      },
      ...overrides,
    }) satisfies GetRequestByMagicLinkResponse,
  problem: (status: 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
