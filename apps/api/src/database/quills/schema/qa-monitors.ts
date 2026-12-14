import {
  typeIdColumn,
  typeIdColumnNullable,
  typeIdWithDefault,
} from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";
import { conversations } from "./conversation";

export const QA_EVALUATOR_TYPES = ["ai", "human"] as const;
export type QaEvaluatorType = (typeof QA_EVALUATOR_TYPES)[number];

export const QA_REVIEW_STATUSES = [
  "open",
  "reviewed",
  "added_to_eval",
  "dismissed",
] as const;
export type QaReviewStatus = (typeof QA_REVIEW_STATUSES)[number];

export type QaScorecardCriterion = {
  id: string;
  name: string;
  description: string;
  weight: number;
  passThreshold: number;
  critical?: boolean;
};

export type QaCriterionScore = {
  criterionId: string;
  name?: string;
  score: number;
  passed: boolean;
  reason?: string;
};

/**
 * Per-workspace QA monitoring scorecards used to evaluate conversations across channels.
 */
export const qaScorecards = quillsSchema
  .table(
    "qa_scorecards",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("qa_sc")("id").notNull(),
      name: text("name").notNull(),
      description: text("description"),
      channels: jsonb("channels").$type<string[]>().notNull().default([]),
      criteria: jsonb("criteria")
        .$type<QaScorecardCriterion[]>()
        .notNull()
        .default([]),
      passThreshold: integer("pass_threshold").notNull().default(75),
      autoGrade: boolean("auto_grade").notNull().default(true),
      enabled: boolean("enabled").notNull().default(true),
      createdByPrincipalId: typeIdColumnNullable("principal")(
        "created_by_principal_id",
      ),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      unique("qa_scorecards_workspace_name_unique").on(
        table.workspaceId,
        table.name,
      ),
      foreignKey({
        name: "qa_scorecards_created_by_principal_id_fkey",
        columns: [table.workspaceId, table.createdByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "qa_scorecards_pass_threshold_check",
        sql`${table.passThreshold} >= 0 AND ${table.passThreshold} <= 100`,
      ),
      index("qa_scorecards_created_by_principal_fk_idx")
        .on(table.workspaceId, table.createdByPrincipalId)
        .where(sql`${table.createdByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Per-conversation QA evaluation results produced by AI or human reviewers.
 */
export const qaEvaluations = quillsSchema
  .table(
    "qa_evaluations",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("qa_ev")("id").notNull(),
      scorecardId: typeIdColumn("qa_sc")("scorecard_id").notNull(),
      conversationId: typeIdColumn("conversation")("conversation_id").notNull(),
      channel: text("channel").notNull(),
      evaluatorType: text("evaluator_type", {
        enum: QA_EVALUATOR_TYPES,
      }).notNull(),
      evaluatorPrincipalId: typeIdColumnNullable("principal")(
        "evaluator_principal_id",
      ),
      overallScore: integer("overall_score").notNull(),
      passed: boolean("passed").notNull(),
      flagged: boolean("flagged").notNull().default(false),
      reviewStatus: text("review_status", { enum: QA_REVIEW_STATUSES })
        .notNull()
        .default("open"),
      criteriaScores: jsonb("criteria_scores")
        .$type<QaCriterionScore[]>()
        .notNull(),
      summary: text("summary"),
      evalCaseId: text("eval_case_id"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "qa_evaluations_scorecard_id_fkey",
        columns: [table.workspaceId, table.scorecardId],
        foreignColumns: [qaScorecards.workspaceId, qaScorecards.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "qa_evaluations_conversation_id_fkey",
        columns: [table.workspaceId, table.conversationId],
        foreignColumns: [conversations.workspaceId, conversations.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "qa_evaluations_evaluator_principal_id_fkey",
        columns: [table.workspaceId, table.evaluatorPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "qa_evaluations_evaluator_type_check",
        sql`${table.evaluatorType} IN ('ai','human')`,
      ),
      check(
        "qa_evaluations_overall_score_check",
        sql`${table.overallScore} >= 0 AND ${table.overallScore} <= 100`,
      ),
      check(
        "qa_evaluations_review_status_check",
        sql`${table.reviewStatus} IN ('open','reviewed','added_to_eval','dismissed')`,
      ),
      index("qa_evaluations_workspace_conversation_idx").on(
        table.workspaceId,
        table.conversationId,
      ),
      index("qa_evaluations_workspace_flagged_created_idx").on(
        table.workspaceId,
        table.flagged,
        table.createdAt,
      ),
      index("qa_evaluations_workspace_scorecard_created_idx").on(
        table.workspaceId,
        table.scorecardId,
        table.createdAt,
      ),
      index("qa_evaluations_evaluator_principal_fk_idx")
        .on(table.workspaceId, table.evaluatorPrincipalId)
        .where(sql`${table.evaluatorPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type QaScorecard = typeof qaScorecards.$inferSelect;
export type NewQaScorecard = typeof qaScorecards.$inferInsert;
export type QaEvaluation = typeof qaEvaluations.$inferSelect;
export type NewQaEvaluation = typeof qaEvaluations.$inferInsert;
