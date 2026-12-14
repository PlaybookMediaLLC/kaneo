import type { GetAssistantChannelsResponse } from "./get-assistant-channels";
export const getAssistantChannelsFixture = {
  ok: (overrides: Partial<GetAssistantChannelsResponse> = {}) =>
    ({
      ...{ channels: [] },
      ...overrides,
    }) satisfies GetAssistantChannelsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
