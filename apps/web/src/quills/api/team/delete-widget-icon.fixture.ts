import type { DeleteWidgetIconResponse } from "./delete-widget-icon";
export const deleteWidgetIconFixture = {
  ok: (overrides: Partial<DeleteWidgetIconResponse> = {}) =>
    ({
      ...{ changed: false },
      ...overrides,
    }) satisfies DeleteWidgetIconResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
