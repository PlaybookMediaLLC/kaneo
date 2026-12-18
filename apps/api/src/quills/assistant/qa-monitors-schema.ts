// Zod request/response schemas and scoped query helpers for QA monitor routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  aggregateQaMetrics,
  buildEvalCaseFromQaEvaluation,
  qaCriterionSchema,
  type QaRubricScoreResult,
} from "@quills/ai/qa";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  settings,
  type StoredAssistantConfig,
} from "../../database/quills/schema/auth";
import { conversationMessages } from "../../database/quills/schema/conversation";
import {
  QA_EVALUATOR_TYPES,
  QA_REVIEW_STATUSES,
  qaEvaluations,
  qaScorecards,
  type QaCriterionScore,
  type QaScorecardCriterion,
} from "../../database/quills/schema/qa-monitors";
import { responseTimestamp, z } from "../../openapi";
import type { Database } from "../framework/define-route";

export const MAX_QA_SCORECARDS = 50;
const MAX_STORED_QA_EVAL_CASES = 200;

export const scorecardColumns = {
  id: qaScorecards.id,
  name: qaScorecards.name,
  description: qaScorecards.description,
  channels: qaScorecards.channels,
  criteria: qaScorecards.criteria,
  passThreshold: qaScorecards.passThreshold,
  autoGrade: qaScorecards.autoGrade,
  enabled: qaScorecards.enabled,
  createdByPrincipalId: qaScorecards.createdByPrincipalId,
  createdAt: qaScorecards.createdAt,
  updatedAt: qaScorecards.updatedAt,
};

export const evaluationColumns = {
  id: qaEvaluations.id,
  scorecardId: qaEvaluations.scorecardId,
  conversationId: qaEvaluations.conversationId,
  channel: qaEvaluations.channel,
  evaluatorType: qaEvaluations.evaluatorType,
  evaluatorPrincipalId: qaEvaluations.evaluatorPrincipalId,
  overallScore: qaEvaluations.overallScore,
  passed: qaEvaluations.passed,
  flagged: qaEvaluations.flagged,
  reviewStatus: qaEvaluations.reviewStatus,
  criteriaScores: qaEvaluations.criteriaScores,
  summary: qaEvaluations.summary,
  evalCaseId: qaEvaluations.evalCaseId,
  createdAt: qaEvaluations.createdAt,
  updatedAt: qaEvaluations.updatedAt,
};

export const scorecardParams = z.object({
  scorecardId: flexibleToTypeIdSchema("qa_sc"),
});
export const evaluationParams = z.object({
  evaluationId: flexibleToTypeIdSchema("qa_ev"),
});

export const qaCriterionInputSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  weight: z.number().min(1).max(100),
  passThreshold: z.number().min(0).max(100),
  critical: z.boolean().optional(),
});

export const qaCriterionResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  weight: z.number(),
  passThreshold: z.number(),
  critical: z.boolean().optional(),
});

export const qaScorecardSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  channels: z.array(z.string()),
  criteria: z.array(qaCriterionResponseSchema),
  passThreshold: z.number().int(),
  autoGrade: z.boolean(),
  enabled: z.boolean(),
  createdByPrincipalId: z.string().nullable(),
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export const createScorecardBody = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  channels: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  criteria: z.array(qaCriterionInputSchema).min(1).max(30),
  passThreshold: z.number().int().min(0).max(100).default(75),
  autoGrade: z.boolean().default(true),
  enabled: z.boolean().default(true),
});

export const updateScorecardBody = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    channels: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    criteria: z.array(qaCriterionInputSchema).min(1).max(30).optional(),
    passThreshold: z.number().int().min(0).max(100).optional(),
    autoGrade: z.boolean().optional(),
    enabled: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "At least one field is required");

export const qaCriterionScoreInputSchema = z.object({
  criterionId: z.string().trim().min(1).max(64),
  score: z.number().min(0).max(100),
  passed: z.boolean(),
  rationale: z.string().trim().max(1000).default(""),
  evidenceQuote: z.string().trim().max(500).optional(),
});

export const qaCriterionScoreResponseSchema = z.object({
  criterionId: z.string(),
  name: z.string().optional(),
  score: z.number(),
  passed: z.boolean(),
  reason: z.string().optional(),
});

export const qaEvaluationSchema = z.object({
  id: z.string(),
  scorecardId: z.string(),
  conversationId: z.string(),
  channel: z.string(),
  evaluatorType: z.enum(QA_EVALUATOR_TYPES),
  evaluatorPrincipalId: z.string().nullable(),
  overallScore: z.number().int(),
  passed: z.boolean(),
  flagged: z.boolean(),
  reviewStatus: z.enum(QA_REVIEW_STATUSES),
  criteriaScores: z.array(qaCriterionScoreResponseSchema),
  summary: z.string().nullable(),
  evalCaseId: z.string().nullable(),
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export const listEvaluationsQuery = z.object({
  flagged: z.enum(["true", "false"]).optional(),
  reviewStatus: z.enum(QA_REVIEW_STATUSES).optional(),
  channel: z.string().trim().min(1).max(40).optional(),
  scorecardId: flexibleToTypeIdSchema("qa_sc").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const createEvaluationBody = z.object({
  conversationId: flexibleToTypeIdSchema("conversation"),
  scorecardId: flexibleToTypeIdSchema("qa_sc"),
  evaluatorType: z.enum(QA_EVALUATOR_TYPES).default("human"),
  scores: z.array(qaCriterionScoreInputSchema).min(1).max(30),
  summary: z.string().trim().max(2000).nullable().optional(),
});

export const reviewEvaluationBody = z.object({
  reviewStatus: z.enum(["reviewed", "dismissed"]),
});

export const addToEvalBody = z.object({
  expectedBehavior: z.string().trim().min(1).max(500).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const addToEvalResponse = z.object({
  evaluation: qaEvaluationSchema,
  evalCaseId: z.string(),
  caseKey: z.string(),
  name: z.string(),
});

export const qaMetricsQuery = z.object({
  channel: z.string().trim().min(1).max(40).optional(),
  scorecardId: flexibleToTypeIdSchema("qa_sc").optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export const qaMetricsResponse = z.object({
  totalEvaluations: z.number().int(),
  passRate: z.number(),
  averageScore: z.number(),
  flaggedCount: z.number().int(),
  byChannel: z.array(
    z.object({
      channel: z.string(),
      total: z.number().int(),
      passed: z.number().int(),
      passRate: z.number(),
      averageScore: z.number(),
      flaggedCount: z.number().int(),
    }),
  ),
  byCriterion: z.array(
    z.object({
      criterionId: z.string(),
      name: z.string().optional(),
      total: z.number().int(),
      passed: z.number().int(),
      passRate: z.number(),
      averageScore: z.number(),
    }),
  ),
});

export function validateScorecardCriteria(
  criteria: readonly z.output<typeof qaCriterionInputSchema>[],
): QaScorecardCriterion[] {
  return criteria.map((criterion) => qaCriterionSchema.parse(criterion));
}

export function mapRubricBreakdownToStored(
  scored: QaRubricScoreResult,
): QaCriterionScore[] {
  return scored.breakdown.map((item) => ({
    criterionId: item.criterionId,
    name: item.name,
    score: Math.round(item.score),
    passed: item.passed,
    reason: item.rationale,
  }));
}

export function buildQaMetricsResponse(
  rows: readonly {
    channel: string;
    overallScore: number;
    passed: boolean;
    flagged: boolean;
    criteriaScores: QaCriterionScore[];
  }[],
) {
  const aggregated = aggregateQaMetrics(
    rows.map((row) => ({
      channel: row.channel,
      overallScore: row.overallScore,
      passed: row.passed,
      flaggedForReview: row.flagged,
      breakdown: row.criteriaScores.map((item) => ({
        criterionId: item.criterionId,
        name: item.name ?? item.criterionId,
        score: item.score,
        passed: item.passed,
      })),
    })),
  );
  return {
    totalEvaluations: aggregated.totalEvaluations,
    passRate: aggregated.passRate,
    averageScore: aggregated.averageScore,
    flaggedCount: aggregated.flaggedCount,
    byChannel: Object.entries(aggregated.byChannel).map(([channel, stats]) => ({
      channel,
      ...stats,
    })),
    byCriterion: Object.values(aggregated.byCriterion),
  };
}

export async function loadConversationSnippet(
  db: Database,
  conversationId: typeof qaEvaluations.$inferSelect.conversationId,
  fallbackSubject: string | null,
) {
  const messages = await db
    .select({
      senderType: conversationMessages.senderType,
      content: conversationMessages.content,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.isInternal, false),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(20);
  const customerMsg = messages.find((m) => m.senderType === "visitor");
  const assistantMsg = messages.find((m) => m.senderType === "agent");
  return {
    customerPrompt:
      customerMsg?.content.trim() ||
      fallbackSubject?.trim() ||
      "Customer support conversation",
    assistantReply: assistantMsg?.content.trim() || "",
  };
}

export async function requireScorecard(
  db: Database,
  scorecardId: typeof qaScorecards.$inferSelect.id,
) {
  const [scorecard] = await db
    .select(scorecardColumns)
    .from(qaScorecards)
    .where(eq(qaScorecards.id, scorecardId))
    .limit(1);
  if (!scorecard)
    throw new HTTPException(404, { message: "QA scorecard not found" });
  return scorecard;
}

export async function requireEvaluationForUpdate(
  db: Database,
  evaluationId: typeof qaEvaluations.$inferSelect.id,
) {
  const [evaluation] = await db
    .select(evaluationColumns)
    .from(qaEvaluations)
    .where(eq(qaEvaluations.id, evaluationId))
    .for("update");
  if (!evaluation)
    throw new HTTPException(404, { message: "QA evaluation not found" });
  return evaluation;
}

export async function appendEvalCaseToSettings(
  db: Database,
  evalCase: ReturnType<typeof buildEvalCaseFromQaEvaluation>,
) {
  const [settingsRow] = await db
    .select({ config: settings.assistantConfig })
    .from(settings)
    .limit(1);
  if (!settingsRow) return;
  const existing = (settingsRow.config ?? {}) as StoredAssistantConfig & {
    qaEvalCases?: Array<{ caseKey: string } & Record<string, unknown>>;
  };
  const current = Array.isArray(existing.qaEvalCases)
    ? existing.qaEvalCases.filter((item) => item.caseKey !== evalCase.caseKey)
    : [];
  const nextCases = [...current, evalCase].slice(-MAX_STORED_QA_EVAL_CASES);
  await db.update(settings).set({
    assistantConfig: {
      ...existing,
      qaEvalCases: nextCases,
    } as StoredAssistantConfig,
    assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
  });
}
