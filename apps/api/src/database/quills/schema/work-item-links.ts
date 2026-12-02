import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";

export const WORK_ITEM_NODE_TYPES = [
  "post",
  "ticket",
  "conversation",
  "task",
  "board",
  "project",
  "gh_issue",
  "external",
] as const;
export type WorkItemNodeType = (typeof WORK_ITEM_NODE_TYPES)[number];

export const WORK_ITEM_RELATIONS = [
  "implements",
  "duplicates",
  "blocks",
  "tracks",
  "belongs_to",
  "relates_to",
] as const;
export type WorkItemRelation = (typeof WORK_ITEM_RELATIONS)[number];

export const WORK_ITEM_SYNC_MODES = ["none", "pull", "push", "both"] as const;
export type WorkItemSyncMode = (typeof WORK_ITEM_SYNC_MODES)[number];

export const WORK_ITEM_ACTOR_TYPES = ["user", "system", "integration"] as const;
export type WorkItemActorType = (typeof WORK_ITEM_ACTOR_TYPES)[number];

export interface WorkItemLinkMetadata {
  [key: string]: unknown;
  integrationId?: string | null;
  kaneoIntegrationId?: string | null;
  integrationType?: string | null;
  externalUrl?: string | null;
  externalDisplayId?: string | null;
  remoteTitle?: string | null;
  source?: string | null;
  mergedFromIds?: string[];
}

function workItemLinkChecks(table: {
  sourceType: unknown;
  sourceId: unknown;
  targetType: unknown;
  targetId: unknown;
  relation: unknown;
  syncMode: unknown;
  actorType: unknown;
}) {
  return [
    check(
      "work_item_link_no_self_check",
      sql`NOT (${table.sourceType} = ${table.targetType} AND ${table.sourceId} = ${table.targetId})`,
    ),
    check(
      "work_item_link_source_type_check",
      sql`${table.sourceType} IN ('post', 'ticket', 'conversation', 'task', 'board', 'project', 'gh_issue', 'external')`,
    ),
    check(
      "work_item_link_target_type_check",
      sql`${table.targetType} IN ('post', 'ticket', 'conversation', 'task', 'board', 'project', 'gh_issue', 'external')`,
    ),
    check(
      "work_item_link_relation_check",
      sql`${table.relation} IN ('implements', 'duplicates', 'blocks', 'tracks', 'belongs_to', 'relates_to')`,
    ),
    check(
      "work_item_link_sync_mode_check",
      sql`${table.syncMode} IN ('none', 'pull', 'push', 'both')`,
    ),
    check(
      "work_item_link_actor_type_check",
      sql`${table.actorType} IN ('user', 'system', 'integration')`,
    ),
    check(
      "work_item_link_symmetric_order_check",
      sql`${table.relation} NOT IN ('duplicates', 'relates_to') OR (${table.sourceType}, ${table.sourceId}) < (${table.targetType}, ${table.targetId})`,
    ),
  ];
}

/**
 * Unified many-to-many link graph across posts, tickets, conversations, Kaneo tasks,
 * boards, projects, GitHub issues and external issues (#297).
 *
 * `source_id` / `target_id` store canonical DB identifiers (UUID text for Quills TypeID entities,
 * CUID2 text for Kaneo tasks/projects, and canonical external keys for external issues) so SQL
 * compatibility triggers and application queries always match.
 */
export const workItemLinks = quillsSchema
  .table(
    "work_item_link",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("wil")("id").notNull(),
      sourceType: text("source_type").$type<WorkItemNodeType>().notNull(),
      sourceId: text("source_id").notNull(),
      targetType: text("target_type").$type<WorkItemNodeType>().notNull(),
      targetId: text("target_id").notNull(),
      relation: text("relation")
        .$type<WorkItemRelation>()
        .notNull()
        .default("relates_to"),
      externalState: text("external_state"),
      externalStateName: text("external_state_name"),
      targetIsFinal: boolean("target_is_final"),
      targetColumnId: text("target_column_id"),
      syncMode: text("sync_mode")
        .$type<WorkItemSyncMode>()
        .notNull()
        .default("both"),
      lastSyncedRevision: bigint("last_synced_revision", { mode: "bigint" }),
      lastSyncedVersion: text("last_synced_version"),
      syncedAt: timestamp("synced_at", { withTimezone: true }),
      createdByPrincipalId: typeIdColumnNullable("principal")(
        "created_by_principal_id",
      ),
      actorType: text("actor_type")
        .$type<WorkItemActorType>()
        .notNull()
        .default("user"),
      metadata: jsonb("metadata")
        .$type<WorkItemLinkMetadata>()
        .notNull()
        .default({}),
      createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "work_item_link_created_by_fk",
        columns: [table.workspaceId, table.createdByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      uniqueIndex("work_item_link_unique").on(
        table.workspaceId,
        table.relation,
        table.sourceId,
        table.sourceType,
        table.targetId,
        table.targetType,
      ),
      index("work_item_link_ws_source_idx").on(
        table.workspaceId,
        table.sourceType,
        table.sourceId,
      ),
      index("work_item_link_ws_target_idx").on(
        table.workspaceId,
        table.targetType,
        table.targetId,
      ),
      index("work_item_link_task_reconcile_idx")
        .on(table.workspaceId, table.targetId, table.lastSyncedRevision)
        .where(
          sql`${table.targetType} = 'task' AND ${table.syncMode} IN ('pull', 'both')`,
        ),
      index("work_item_link_created_by_principal_fk_idx")
        .on(table.workspaceId, table.createdByPrincipalId)
        .where(sql`${table.createdByPrincipalId} IS NOT NULL`),
      ...workItemLinkChecks(table),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type WorkItemLinkRow = typeof workItemLinks.$inferSelect;
export type NewWorkItemLinkRow = typeof workItemLinks.$inferInsert;
