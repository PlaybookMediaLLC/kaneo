import type { ListVoiceSessionsResponse } from "./list-voice-sessions";
export const listVoiceSessionsFixture = {
  ok: (overrides: Partial<ListVoiceSessionsResponse> = {}) =>
    ({ ...{ items: [] }, ...overrides }) satisfies ListVoiceSessionsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
