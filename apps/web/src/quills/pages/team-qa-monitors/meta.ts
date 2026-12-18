import type { PageMeta } from "../../core/types";

export const meta = {
  id: "team-qa-monitors",
  feature: "team-qa-monitors",
  route: "/feedback/$workspaceId/qa-monitors",
  audience: "teammate",
  mailLinked: false,
  token: "none",
  operations: [
    "listQuillsQaScorecards",
    "createQuillsQaScorecard",
    "updateQuillsQaScorecard",
    "deleteQuillsQaScorecard",
    "listQuillsQaEvaluations",
    "createQuillsQaEvaluation",
    "reviewQuillsQaEvaluation",
    "addQuillsQaEvaluationToEvalSuite",
    "getQuillsQaMetrics",
  ],
  states: ["loading", "failed", "empty", "ready", "done"],
} satisfies PageMeta;
