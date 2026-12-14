import type { GetQaMetricsResponse } from "../../api/team/get-qa-metrics";
import type { ListQaEvaluationsResponse } from "../../api/team/list-qa-evaluations";
import type { ListQaScorecardsResponse } from "../../api/team/list-qa-scorecards";

export type QaScorecardItem = ListQaScorecardsResponse["items"][number];
export type QaScorecardCriterionItem = QaScorecardItem["criteria"][number];
export type QaEvaluationItem = ListQaEvaluationsResponse["items"][number];
export type QaReviewStatus = QaEvaluationItem["reviewStatus"];
export type {
  GetQaMetricsResponse,
  ListQaEvaluationsResponse,
  ListQaScorecardsResponse,
};

export interface CriterionDraft {
  key: string;
  id: string;
  name: string;
  description: string;
  weight: number;
  passThreshold: number;
  critical: boolean;
}

export interface ScorecardFormDraft {
  name: string;
  description: string;
  channels: string[];
  passThreshold: number;
  autoGrade: boolean;
  enabled: boolean;
  criteria: CriterionDraft[];
}

export interface ScorecardFormValues {
  name: string;
  description: string | null;
  channels: string[];
  passThreshold: number;
  autoGrade: boolean;
  enabled: boolean;
  criteria: Array<{
    id: string;
    name: string;
    description: string;
    weight: number;
    passThreshold: number;
    critical?: boolean;
  }>;
}

export interface GradeCriterionDraft {
  criterionId: string;
  score: number;
  passed: boolean;
  rationale: string;
}

export interface GradeConversationValues {
  scorecardId: string;
  conversationId: string;
  scores: GradeCriterionDraft[];
  summary: string | null;
}

export type GradeDraftMap = Record<
  string,
  { score: number; rationale: string }
>;
