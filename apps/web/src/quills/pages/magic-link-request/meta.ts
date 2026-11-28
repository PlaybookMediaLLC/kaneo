import type { PageMeta } from "../../core/types";
export const meta = {
  id: "magic-link-request",
  feature: "conversation",
  route: "/portal/$workspaceId/r/$token",
  audience: "public",
  mailLinked: true,
  token: "none",
  operations: ["getQuillsRequestByMagicLink", "replyQuillsRequestByMagicLink"],
  states: ["loading", "failed", "ready", "done"],
} satisfies PageMeta;
