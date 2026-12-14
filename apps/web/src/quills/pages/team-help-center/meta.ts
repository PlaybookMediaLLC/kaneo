import type { PageMeta } from "../../core/types";

export const meta = {
  id: "team-help-center",
  feature: "content-admin",
  route: "/feedback/$workspaceId/help-center",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsHelpCenterCategories",
    "listQuillsHelpCenterArticles",
  ],
  states: ["loading", "failed", "ready"],
} satisfies PageMeta;
