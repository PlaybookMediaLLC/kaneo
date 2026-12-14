import type { PageMeta } from "../../core/types";

export const meta = {
  id: "team-pending-actions",
  feature: "team-pending-actions",
  route: "/feedback/$workspaceId/pending-actions",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsAssistantPendingActions",
    "getQuillsAssistantPendingAction",
    "approveQuillsAssistantAction",
    "rejectQuillsAssistantAction",
    "decideQuillsAssistantAction",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
