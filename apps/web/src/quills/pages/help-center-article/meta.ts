import type { PageMeta } from "../../core/types";
export const meta = {
  id: "help-center-article",
  feature: "help-center",
  route: "/portal/$workspaceId/hc/$locale/articles/$idSlug",
  audience: "portal",
  mailLinked: true,
  token: "none",
  operations: [
    "getQuillsPublicHelpCenterScript",
    "getQuillsPublicHelpCenterArticle",
    "createQuillsTrack",
    "recordQuillsPublicArticleFeedback",
  ],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
