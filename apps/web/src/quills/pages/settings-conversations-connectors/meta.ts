import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-connectors",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/connectors",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsConnectors",
    "getQuillsConnector",
    "createQuillsConnector",
    "updateQuillsConnector",
    "deleteQuillsConnector",
    "refreshQuillsConnector",
    "startQuillsConnectorOAuth",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
