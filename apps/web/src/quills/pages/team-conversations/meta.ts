import type { PageMeta } from "../../core/types";
export const meta = {
  id: "team-conversations",
  feature: "team-conversations",
  route: "/feedback/$workspaceId/conversations/mine",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "fetchQuillsAssistantInboxCounts",
    "listQuillsConversationViews",
    "listQuillsConversations",
    "listQuillsPrincipals",
    "getQuillsWorkspaceContext",
    "listQuillsUsers",
    "startQuillsAgentConversation",
    "createQuillsConversationView",
    "updateQuillsConversationView",
    "deleteQuillsConversationView",
    "pinQuillsConversationView",
    "unpinQuillsConversationView",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
