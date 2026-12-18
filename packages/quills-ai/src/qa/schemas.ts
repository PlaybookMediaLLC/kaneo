import { z } from "zod";

export const qaCriterionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  weight: z.number().min(1).max(100),
  passThreshold: z.number().min(0).max(100),
  critical: z.boolean().optional(),
});
export type QaCriterion = z.infer<typeof qaCriterionSchema>;

export const qaCriterionScoreSchema = z.object({
  criterionId: z.string().min(1),
  score: z.number().min(0).max(100),
  passed: z.boolean(),
  rationale: z.string(),
  evidenceQuote: z.string().optional(),
});
export type QaCriterionScore = z.infer<typeof qaCriterionScoreSchema>;

export const qaEvaluationInputSchema = z.object({
  evaluationId: z.string().min(1).optional(),
  conversationId: z.string().min(1),
  channel: z.string().min(1).default("messenger"),
  customerPrompt: z.string().min(1),
  assistantReply: z.string(),
  criteria: z.array(qaCriterionSchema).min(1),
  scores: z.array(qaCriterionScoreSchema),
  overallPassThreshold: z.number().min(0).max(100).default(70),
  expectedBehavior: z.string().optional(),
  tags: z.array(z.string().min(1)).optional(),
});
export type QaEvaluationInput = z.input<typeof qaEvaluationInputSchema>;
export type ParsedQaEvaluationInput = z.output<typeof qaEvaluationInputSchema>;

export type QaCriterionBreakdown = {
  criterionId: string;
  name: string;
  weight: number;
  passThreshold: number;
  critical: boolean;
  score: number;
  passed: boolean;
  rationale: string;
  evidenceQuote?: string;
};

export type QaRubricScoreResult = {
  overallScore: number;
  passed: boolean;
  failedCriticalIds: string[];
  flaggedForReview: boolean;
  breakdown: QaCriterionBreakdown[];
};

export type QaEvaluationRecord = {
  channel?: string;
  overallScore: number;
  passed: boolean;
  flaggedForReview?: boolean;
  breakdown?: readonly Pick<
    QaCriterionBreakdown,
    "criterionId" | "name" | "score" | "passed"
  >[];
  scores?: readonly QaCriterionScore[];
};

export type QaChannelMetrics = {
  total: number;
  passed: number;
  passRate: number;
  averageScore: number;
  flaggedCount: number;
};

export type QaCriterionMetrics = {
  criterionId: string;
  name?: string;
  total: number;
  passed: number;
  passRate: number;
  averageScore: number;
};

export type QaAggregateMetrics = {
  totalEvaluations: number;
  passRate: number;
  averageScore: number;
  flaggedCount: number;
  byChannel: Record<string, QaChannelMetrics>;
  byCriterion: Record<string, QaCriterionMetrics>;
};

export type QaEvalCasePayload = {
  caseKey: string;
  source: "qa_evaluation";
  conversationId: string;
  evaluationId?: string;
  channel: string;
  name: string;
  input: {
    customerMessage: string;
    failingAssistantReply: string;
  };
  assertions: {
    minOverallScore: number;
    requiredCriteriaIds: string[];
    criticalCriteriaIds: string[];
    mustAvoidFailureReasons: string[];
    expectedBehavior: string;
  };
  metadata: {
    originalScore: number;
    originalPassed: boolean;
    failedCriterionIds: string[];
    failedCriticalIds: string[];
    evidenceQuotes: string[];
  };
  tags: string[];
};
