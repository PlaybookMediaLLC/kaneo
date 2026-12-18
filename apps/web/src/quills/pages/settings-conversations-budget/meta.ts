import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-budget",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/budget",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "getQuillsAssistantBudget",
    "updateQuillsAssistantBudget",
    "setQuillsAssistantProviderKeys",
    "deleteQuillsAssistantProviderKeys",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
