import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-workflows",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/workflows",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsWorkflows",
    "getQuillsWorkflowEffectiveness",
    "createQuillsWorkflow",
    "updateQuillsWorkflow",
    "deleteQuillsWorkflow",
    "reorderQuillsWorkflows",
    "publishQuillsWorkflow",
    "pauseQuillsWorkflow",
    "listQuillsWorkflowVersions",
    "restoreQuillsWorkflowVersion",
    "previewQuillsWorkflow",
    "listQuillsWorkflowRuns",
    "listQuillsWorkflowRunEvents",
    "listQuillsPrincipals",
    "listQuillsTeams",
    "listQuillsConversationTags",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
