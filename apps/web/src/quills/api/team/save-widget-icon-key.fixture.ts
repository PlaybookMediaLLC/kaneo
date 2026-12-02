import type { SaveWidgetIconKeyResponse } from "./save-widget-icon-key";
export const saveWidgetIconKeyFixture = {
  ok: (overrides: Partial<SaveWidgetIconKeyResponse> = {}) =>
    ({
      ...{ changed: false },
      ...overrides,
    }) satisfies SaveWidgetIconKeyResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
