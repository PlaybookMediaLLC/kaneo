import type { GetVoiceSessionResponse } from "./get-voice-session";
export const getVoiceSessionFixture = {
  ok: (overrides: Partial<GetVoiceSessionResponse> = {}) =>
    ({
      ...{
        id: "id_test_1",
        conversationId: "conversation_id_test_1",
        channelAccountId: null,
        provider: "twilio",
        externalCallId: "external_call_id_test_1",
        direction: "inbound",
        fromNumber: "value",
        toNumber: "value",
        status: "ringing",
        durationSecs: 0,
        recordingUrl: null,
        handoffReason: null,
        startedAt: "2026-01-01T00:00:00.000Z",
        endedAt: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        messages: [],
      },
      ...overrides,
    }) satisfies GetVoiceSessionResponse,
  problem: (status: 401 | 403 | 404 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
