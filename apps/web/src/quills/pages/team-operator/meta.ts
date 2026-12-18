import type { PageMeta } from "../../core/types";

export const meta = {
  id: "team-operator",
  feature: "team-operator",
  route: "/feedback/$workspaceId/operator",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "getQuillsOperatorOverview",
    "listQuillsOperatorThreads",
    "createQuillsOperatorThread",
    "getQuillsOperatorThread",
    "postQuillsOperatorMessage",
    "listQuillsOperatorProposals",
    "createQuillsOperatorProposal",
    "applyQuillsOperatorProposal",
    "rejectQuillsOperatorProposal",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
