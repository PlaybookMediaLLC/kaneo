import type { UpdateAssistantChannelModeResponse } from "./update-assistant-channel-mode";
export const updateAssistantChannelModeFixture = {
  ok: (overrides: Partial<UpdateAssistantChannelModeResponse> = {}) =>
    ({
      ...{ channel: "messenger", mode: "off", confidenceThreshold: 0 },
      ...overrides,
    }) satisfies UpdateAssistantChannelModeResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
