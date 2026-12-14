import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-skills",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/skills",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsSkills",
    "createQuillsSkill",
    "updateQuillsSkill",
    "deleteQuillsSkill",
    "listQuillsAssistantTools",
    "listQuillsConnectors",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
