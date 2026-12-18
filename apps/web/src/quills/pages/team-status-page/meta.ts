import type { PageMeta } from "../../core/types";

export const meta = {
  id: "team-status-page",
  feature: "content-admin",
  route: "/feedback/$workspaceId/status-page",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: ["getQuillsStatusSummary", "listQuillsStatusIncidents"],
  states: ["loading", "failed", "ready"],
} satisfies PageMeta;
