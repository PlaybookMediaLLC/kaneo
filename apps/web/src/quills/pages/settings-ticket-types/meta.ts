import type { PageMeta } from "../../core/types";
export const meta = {
  id: "settings-ticket-types",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/ticket-types",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsTicketTypes",
    "createQuillsTicketType",
    "updateQuillsTicketType",
    "archiveQuillsTicketType",
    "restoreQuillsTicketType",
    "listQuillsTicketStatuses",
    "createQuillsTicketStatus",
    "updateQuillsTicketStatus",
    "reorderQuillsTicketStatuses",
    "deleteQuillsTicketStatus",
    "getQuillsTicketStageLabels",
    "setQuillsTicketStageLabels",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
