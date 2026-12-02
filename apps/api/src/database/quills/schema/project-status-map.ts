import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { columnTable, projectTable } from "../../schema";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { postStatuses } from "./statuses";
import { ticketStatuses } from "./tickets";

export const STATUS_MAP_DIRECTIONS = [
  "both",
  "task_to_quills",
  "quills_to_task",
  "none",
] as const;
export type StatusMapDirection = (typeof STATUS_MAP_DIRECTIONS)[number];

export const MULTI_TASK_POLICIES = ["all_final", "any_final"] as const;
export type MultiTaskPolicy = (typeof MULTI_TASK_POLICIES)[number];

/**
 * Per-project status mapping between Kaneo columns, Quills post statuses, and
 * Quills ticket statuses (#297). A database trigger additionally enforces that
 * `column_id` belongs to `project_id`.
 */
export const projectStatusMap = quillsSchema
  .table(
    "project_status_map",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("psmap")("id").notNull(),
      projectId: text("project_id").notNull(),
      columnId: text("column_id")
        .notNull()
        .references(() => columnTable.id, { onDelete: "cascade" }),
      postStatusId: typeIdColumnNullable("post_status")("post_status_id"),
      ticketStatusId: typeIdColumnNullable("ticket_status")("ticket_status_id"),
      syncDirection: text("sync_direction")
        .$type<StatusMapDirection>()
        .notNull()
        .default("task_to_quills"),
      multiTaskPolicy: text("multi_task_policy")
        .$type<MultiTaskPolicy>()
        .notNull()
        .default("all_final"),
      reopenOnRegress: boolean("reopen_on_regress").notNull().default(true),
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
        name: "project_status_map_project_fk",
        columns: [table.workspaceId, table.projectId],
        foreignColumns: [projectTable.workspaceId, projectTable.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "project_status_map_post_status_fk",
        columns: [table.workspaceId, table.postStatusId],
        foreignColumns: [postStatuses.workspaceId, postStatuses.id],
      }).onDelete("set null"),
      foreignKey({
        name: "project_status_map_ticket_status_fk",
        columns: [table.workspaceId, table.ticketStatusId],
        foreignColumns: [ticketStatuses.workspaceId, ticketStatuses.id],
      }).onDelete("set null"),
      uniqueIndex("project_status_map_ws_column_project_uq").on(
        table.workspaceId,
        table.columnId,
        table.projectId,
      ),
      index("project_status_map_column_fk_idx").on(table.columnId),
      index("project_status_map_ws_project_idx").on(
        table.workspaceId,
        table.projectId,
      ),
      index("project_status_map_post_status_fk_idx")
        .on(table.workspaceId, table.postStatusId)
        .where(sql`${table.postStatusId} IS NOT NULL`),
      index("project_status_map_ticket_status_fk_idx")
        .on(table.workspaceId, table.ticketStatusId)
        .where(sql`${table.ticketStatusId} IS NOT NULL`),
      check(
        "project_status_map_direction_check",
        sql`${table.syncDirection} IN ('both', 'task_to_quills', 'quills_to_task', 'none')`,
      ),
      check(
        "project_status_map_multi_task_policy_check",
        sql`${table.multiTaskPolicy} IN ('all_final', 'any_final')`,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type ProjectStatusMapRow = typeof projectStatusMap.$inferSelect;
export type NewProjectStatusMapRow = typeof projectStatusMap.$inferInsert;
