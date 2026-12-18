import type { PageMeta } from "../../core/types";

export const meta = {
  id: "settings-conversations-slas",
  feature: "settings-conversations",
  route: "/feedback/$workspaceId/settings/conversations/slas",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsSlaPolicies",
    "getQuillsSlaOfficeHours",
    "createQuillsSlaPolicy",
    "updateQuillsSlaPolicy",
    "archiveQuillsSlaPolicy",
    "restoreQuillsSlaPolicy",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
