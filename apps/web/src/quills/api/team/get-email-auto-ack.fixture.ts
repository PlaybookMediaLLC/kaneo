import type { GetEmailAutoAckResponse } from "./get-email-auto-ack";
export const getEmailAutoAckFixture = {
  ok: (overrides: Partial<GetEmailAutoAckResponse> = {}) =>
    ({
      ...{
        enabled: false,
        onlyOutsideOfficeHours: false,
        cooldownHours: 24,
        subject: null,
        variables: [],
        nextOpening: "",
        officeHoursEnabled: false,
        delaySeconds: 0,
        skipIfMedianUnderMinutes: 0,
        includeWaitEstimate: false,
        includeKbSuggestions: false,
        maxPerConversation: 1,
      },
      ...overrides,
    }) satisfies GetEmailAutoAckResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
