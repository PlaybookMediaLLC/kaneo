import {
  typeIdColumn,
  typeIdColumnNullable,
  typeIdWithDefault,
} from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";

export const OPERATOR_THREAD_SOURCES = ["web", "slack"] as const;
export type OperatorThreadSource = (typeof OPERATOR_THREAD_SOURCES)[number];

export const OPERATOR_MESSAGE_ROLES = ["user", "operator"] as const;
export type OperatorMessageRole = (typeof OPERATOR_MESSAGE_ROLES)[number];

export const OPERATOR_PROPOSAL_TARGET_TYPES = [
  "kb_article",
  "agent_skill",
  "assistant_guidance",
] as const;
export type OperatorProposalTargetType =
  (typeof OPERATOR_PROPOSAL_TARGET_TYPES)[number];

export const OPERATOR_PROPOSAL_ACTIONS = [
  "create",
  "update",
  "disable",
] as const;
export type OperatorProposalAction = (typeof OPERATOR_PROPOSAL_ACTIONS)[number];

export const OPERATOR_PROPOSAL_STATUSES = [
  "pending",
  "applied",
  "rejected",
  "superseded",
] as const;
export type OperatorProposalStatus =
  (typeof OPERATOR_PROPOSAL_STATUSES)[number];

/**
 * Operator threads where teammates collaborate with the AI operations advisor in web or Slack.
 */
export const operatorThreads = quillsSchema
  .table(
    "operator_threads",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("op_thr")("id").notNull(),
      title: text("title").notNull(),
      source: text("source", { enum: OPERATOR_THREAD_SOURCES })
        .notNull()
        .default("web"),
      externalChannelRef: text("external_channel_ref"),
      createdByPrincipalId: typeIdColumnNullable("principal")(
        "created_by_principal_id",
      ),
      lastMessageAt: timestamp("last_message_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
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
        name: "operator_threads_created_by_principal_id_fkey",
        columns: [table.workspaceId, table.createdByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "operator_threads_source_check",
        sql`${table.source} IN ('web','slack')`,
      ),
      index("operator_threads_workspace_last_msg_idx").on(
        table.workspaceId,
        table.lastMessageAt,
      ),
      index("operator_threads_created_by_principal_fk_idx")
        .on(table.workspaceId, table.createdByPrincipalId)
        .where(sql`${table.createdByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Messages exchanged within an operator thread, carrying structured supporting evidence.
 */
export const operatorMessages = quillsSchema
  .table(
    "operator_messages",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("op_msg")("id").notNull(),
      threadId: typeIdColumn("op_thr")("thread_id").notNull(),
      role: text("role", { enum: OPERATOR_MESSAGE_ROLES }).notNull(),
      content: text("content").notNull(),
      evidence: jsonb("evidence")
        .$type<Record<string, unknown>[]>()
        .notNull()
        .default([]),
      authorPrincipalId: typeIdColumnNullable("principal")(
        "author_principal_id",
      ),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "operator_messages_thread_id_fkey",
        columns: [table.workspaceId, table.threadId],
        foreignColumns: [operatorThreads.workspaceId, operatorThreads.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "operator_messages_author_principal_id_fkey",
        columns: [table.workspaceId, table.authorPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "operator_messages_role_check",
        sql`${table.role} IN ('user','operator')`,
      ),
      index("operator_messages_workspace_thread_created_idx").on(
        table.workspaceId,
        table.threadId,
        table.createdAt,
      ),
      index("operator_messages_author_principal_fk_idx")
        .on(table.workspaceId, table.authorPrincipalId)
        .where(sql`${table.authorPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Reviewable change proposals suggested by the operator against KB articles, agent skills, or guidance.
 */
export const operatorProposals = quillsSchema
  .table(
    "operator_proposals",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("op_prp")("id").notNull(),
      threadId: typeIdColumnNullable("op_thr")("thread_id"),
      targetType: text("target_type", {
        enum: OPERATOR_PROPOSAL_TARGET_TYPES,
      }).notNull(),
      targetId: text("target_id"),
      action: text("action", { enum: OPERATOR_PROPOSAL_ACTIONS }).notNull(),
      title: text("title").notNull(),
      rationale: text("rationale").notNull(),
      diffBefore: jsonb("diff_before").$type<Record<string, unknown> | null>(),
      diffAfter: jsonb("diff_after").$type<Record<string, unknown>>().notNull(),
      evidenceRefs: jsonb("evidence_refs")
        .$type<Record<string, unknown>[]>()
        .notNull()
        .default([]),
      status: text("status", { enum: OPERATOR_PROPOSAL_STATUSES })
        .notNull()
        .default("pending"),
      proposedByPrincipalId: typeIdColumnNullable("principal")(
        "proposed_by_principal_id",
      ),
      reviewedByPrincipalId: typeIdColumnNullable("principal")(
        "reviewed_by_principal_id",
      ),
      reviewNote: text("review_note"),
      reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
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
        name: "operator_proposals_thread_id_fkey",
        columns: [table.workspaceId, table.threadId],
        foreignColumns: [operatorThreads.workspaceId, operatorThreads.id],
      }).onDelete("set null"),
      foreignKey({
        name: "operator_proposals_proposed_by_principal_id_fkey",
        columns: [table.workspaceId, table.proposedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      foreignKey({
        name: "operator_proposals_reviewed_by_principal_id_fkey",
        columns: [table.workspaceId, table.reviewedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "operator_proposals_target_type_check",
        sql`${table.targetType} IN ('kb_article','agent_skill','assistant_guidance')`,
      ),
      check(
        "operator_proposals_action_check",
        sql`${table.action} IN ('create','update','disable')`,
      ),
      check(
        "operator_proposals_status_check",
        sql`${table.status} IN ('pending','applied','rejected','superseded')`,
      ),
      index("operator_proposals_workspace_status_created_idx").on(
        table.workspaceId,
        table.status,
        table.createdAt,
      ),
      index("operator_proposals_thread_fk_idx")
        .on(table.workspaceId, table.threadId)
        .where(sql`${table.threadId} IS NOT NULL`),
      index("operator_proposals_proposed_by_principal_fk_idx")
        .on(table.workspaceId, table.proposedByPrincipalId)
        .where(sql`${table.proposedByPrincipalId} IS NOT NULL`),
      index("operator_proposals_reviewed_by_principal_fk_idx")
        .on(table.workspaceId, table.reviewedByPrincipalId)
        .where(sql`${table.reviewedByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type OperatorThread = typeof operatorThreads.$inferSelect;
export type NewOperatorThread = typeof operatorThreads.$inferInsert;
export type OperatorMessage = typeof operatorMessages.$inferSelect;
export type NewOperatorMessage = typeof operatorMessages.$inferInsert;
export type OperatorProposal = typeof operatorProposals.$inferSelect;
export type NewOperatorProposal = typeof operatorProposals.$inferInsert;
