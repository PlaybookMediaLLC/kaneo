import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-guardrails",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/guardrails",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "getQuillsAssistantChannels",
    "listQuillsAssistantEvalRuns",
    "updateQuillsAssistantChannelMode",
    "listQuillsGuidanceRules",
    "getQuillsGuidanceRuleStats",
    "createQuillsGuidanceRule",
    "updateQuillsGuidanceRule",
    "deleteQuillsGuidanceRule",
    "reorderQuillsGuidanceRules",
    "listQuillsAssistantDeclineTopics",
    "createQuillsAssistantDeclineTopic",
    "updateQuillsAssistantDeclineTopic",
    "deleteQuillsAssistantDeclineTopic",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
