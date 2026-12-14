import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { aiEvalRuns } from "./agent-guardrails";
import { principal } from "./auth";

export const ASSISTANT_RELEASE_STATUSES = [
  "draft",
  "canary",
  "live",
  "rolled_back",
  "archived",
] as const;
export type AssistantReleaseStatus =
  (typeof ASSISTANT_RELEASE_STATUSES)[number];

/**
 * Versioned immutable snapshots of assistant configuration (guidance, skills, guardrails,
 * connectors) supporting staged canary rollout, live promotion, and deterministic rollback.
 */
export const assistantReleaseBundles = quillsSchema
  .table(
    "assistant_release_bundles",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("ai_rel")("id").notNull(),
      version: integer("version").notNull(),
      name: text("name").notNull(),
      notes: text("notes"),
      status: text("status", { enum: ASSISTANT_RELEASE_STATUSES })
        .notNull()
        .default("draft"),
      rolloutPercent: integer("rollout_percent").notNull().default(0),
      snapshotDigest: text("snapshot_digest").notNull(),
      configSnapshot: jsonb("config_snapshot")
        .$type<Record<string, unknown>>()
        .notNull(),
      evalRunId: typeIdColumnNullable("ai_eval_run")("eval_run_id"),
      parentReleaseId: typeIdColumnNullable("ai_rel")("parent_release_id"),
      createdByPrincipalId: typeIdColumnNullable("principal")(
        "created_by_principal_id",
      ),
      publishedByPrincipalId: typeIdColumnNullable("principal")(
        "published_by_principal_id",
      ),
      publishedAt: timestamp("published_at", { withTimezone: true }),
      rolledBackAt: timestamp("rolled_back_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      unique("assistant_release_bundles_workspace_version_unique").on(
        table.workspaceId,
        table.version,
      ),
      uniqueIndex("assistant_release_bundles_one_live_uq")
        .on(table.workspaceId)
        .where(sql`${table.status} = 'live'`),
      uniqueIndex("assistant_release_bundles_one_canary_uq")
        .on(table.workspaceId)
        .where(sql`${table.status} = 'canary'`),
      foreignKey({
        name: "assistant_release_bundles_eval_run_id_fkey",
        columns: [table.workspaceId, table.evalRunId],
        foreignColumns: [aiEvalRuns.workspaceId, aiEvalRuns.id],
      }).onDelete("set null"),
      foreignKey({
        name: "assistant_release_bundles_created_by_principal_id_fkey",
        columns: [table.workspaceId, table.createdByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      foreignKey({
        name: "assistant_release_bundles_published_by_principal_id_fkey",
        columns: [table.workspaceId, table.publishedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "assistant_release_bundles_status_check",
        sql`${table.status} IN ('draft','canary','live','rolled_back','archived')`,
      ),
      check(
        "assistant_release_bundles_rollout_percent_check",
        sql`${table.rolloutPercent} >= 0 AND ${table.rolloutPercent} <= 100`,
      ),
      index("assistant_release_bundles_eval_run_fk_idx")
        .on(table.workspaceId, table.evalRunId)
        .where(sql`${table.evalRunId} IS NOT NULL`),
      index("assistant_release_bundles_created_by_principal_fk_idx")
        .on(table.workspaceId, table.createdByPrincipalId)
        .where(sql`${table.createdByPrincipalId} IS NOT NULL`),
      index("assistant_release_bundles_published_by_principal_fk_idx")
        .on(table.workspaceId, table.publishedByPrincipalId)
        .where(sql`${table.publishedByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type AssistantReleaseBundle =
  typeof assistantReleaseBundles.$inferSelect;
export type NewAssistantReleaseBundle =
  typeof assistantReleaseBundles.$inferInsert;
