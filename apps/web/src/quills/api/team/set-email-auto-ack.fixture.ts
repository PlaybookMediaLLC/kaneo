import type { SetEmailAutoAckResponse } from "./set-email-auto-ack";
export const setEmailAutoAckFixture = {
  ok: (overrides: Partial<SetEmailAutoAckResponse> = {}) =>
    ({
      ...{
        enabled: false,
        onlyOutsideOfficeHours: false,
        cooldownHours: 24,
        subject: null,
        delaySeconds: 0,
        skipIfMedianUnderMinutes: 0,
        includeWaitEstimate: false,
        includeKbSuggestions: false,
        maxPerConversation: 1,
      },
      ...overrides,
    }) satisfies SetEmailAutoAckResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
