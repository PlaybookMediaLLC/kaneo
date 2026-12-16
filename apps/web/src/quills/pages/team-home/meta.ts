import type { PageMeta } from "../../core/types";
export const meta = {
  id: "team-home",
  feature: "team",
  route: "/feedback/$workspaceId",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "fetchQuillsAdminOverview",
    "listQuillsNotifications",
    "getQuillsPost",
    "listQuillsStatuses",
    "setQuillsPostStatus",
    "createQuillsChangelogEntry",
    "listQuillsBoards",
    "getQuillsTeamCounts",
    "getQuillsSetupState",
    "updateQuillsSetupState",
    "applyQuillsWorkspacePreset",
    "setQuillsBoardDelivery",
  ],
  states: ["loading", "failed", "ready"],
} satisfies PageMeta;
