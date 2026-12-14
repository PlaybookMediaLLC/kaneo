import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-evals",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/evals",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: ["listQuillsAssistantEvalRuns", "runQuillsAssistantEval"],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
