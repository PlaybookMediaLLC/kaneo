import type { GetVoiceConfigResponse } from "./get-voice-config";
export const getVoiceConfigFixture = {
  ok: (overrides: Partial<GetVoiceConfigResponse> = {}) =>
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
    }) satisfies GetVoiceConfigResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
