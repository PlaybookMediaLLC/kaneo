import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-channels",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/channels",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "getQuillsVoiceConfig",
    "updateQuillsVoiceConfig",
    "listQuillsVoiceSessions",
    "getQuillsVoiceSession",
    "handoffQuillsVoiceSession",
    "createQuillsVoiceWebrtcToken",
    "listQuillsMessagingChannels",
    "upsertQuillsMessagingChannel",
    "deleteQuillsMessagingChannel",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
