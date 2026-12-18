import type { PageMeta } from "../../core/types";
export const meta = {
  id: "settings-automation",
  feature: "automation",
  route: "/feedback/$workspaceId/settings/automation",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsWorkflows",
    "getQuillsWorkflowEffectiveness",
    "listQuillsWorkflowRuns",
    "reorderQuillsWorkflows",
    "deleteQuillsWorkflow",
    "listQuillsConversationTags",
    "listQuillsTeams",
    "listQuillsPrincipals",
    "listQuillsConversationAttributes",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
