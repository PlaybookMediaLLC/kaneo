import type { StartConnectorOAuthResponse } from "./start-connector-oauth";
export const startConnectorOAuthFixture = {
  ok: (overrides: Partial<StartConnectorOAuthResponse> = {}) =>
    ({
      ...{ authorizationUrl: "value" },
      ...overrides,
    }) satisfies StartConnectorOAuthResponse,
  problem: (status: 400 | 401 | 403 | 404 | 409 | 429 | 502) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
