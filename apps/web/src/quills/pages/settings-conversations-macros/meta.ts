import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-macros",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/macros",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsMacros",
    "createQuillsMacro",
    "updateQuillsMacro",
    "deleteQuillsMacro",
    "listQuillsPrincipals",
    "listQuillsTeams",
    "listQuillsConversationTags",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
