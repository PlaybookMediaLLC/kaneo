import type { GetReplyFollowUpsResponse } from "./get-reply-follow-ups";
export const getReplyFollowUpsFixture = {
  ok: (overrides: Partial<GetReplyFollowUpsResponse> = {}) =>
    ({
      ...{
        version: 0,
        defaultName: null,
        presets: [],
        actionTypes: [
          "assign_agent",
          "assign_team",
          "add_tag",
          "set_priority",
          "snooze",
          "close",
          "set_attribute",
        ],
        priorities: ["none", "low", "medium", "high", "urgent"],
        snoozePresets: ["until_reply", "tomorrow", "next_week"],
        maxActions: 20,
        maxPresets: 10,
      },
      ...overrides,
    }) satisfies GetReplyFollowUpsResponse,
  problem: (status: 401 | 403 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
