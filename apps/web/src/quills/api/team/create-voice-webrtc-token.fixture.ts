import type { CreateVoiceWebrtcTokenResponse } from "./create-voice-webrtc-token";
export const createVoiceWebrtcTokenFixture = {
  ok: (overrides: Partial<CreateVoiceWebrtcTokenResponse> = {}) =>
    ({
      ...{
        roomName: "value",
        token: "mail_link_value",
        expiresAt: "2026-01-01T00:00:00.000Z",
        iceServers: [],
      },
      ...overrides,
    }) satisfies CreateVoiceWebrtcTokenResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
