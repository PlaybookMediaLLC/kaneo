import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-releases",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/releases",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsAssistantReleases",
    "createQuillsAssistantRelease",
    "getQuillsAssistantRelease",
    "diffQuillsAssistantRelease",
    "runQuillsAssistantReleaseEval",
    "promoteQuillsAssistantRelease",
    "rollbackQuillsAssistantRelease",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
