import type { UpdateVoiceConfigResponse } from "./update-voice-config";
export const updateVoiceConfigFixture = {
  ok: (overrides: Partial<UpdateVoiceConfigResponse> = {}) =>
    ({
      ...{
        accountId: null,
        provider: "twilio",
        enabled: false,
        phoneNumber: null,
        sipDomain: null,
        greetingText: "value",
        handoffNumber: null,
        webhookUrl: null,
        hasCredentials: false,
        updatedAt: null,
      },
      ...overrides,
    }) satisfies UpdateVoiceConfigResponse,
  problem: (status: 401 | 403 | 409 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
