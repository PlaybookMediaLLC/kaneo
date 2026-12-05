import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";

/**
 * Per-project configuration for optional unmodified Orchestrator GitHub issue intake (#12).
 * Stored in `quills` so no upstream Kaneo migration is required.
 */
export const githubAgentIntakeConfigs = quillsSchema
  .table(
    "github_agent_intake_configs",
    {
      workspaceId: workspaceColumn(),
      kaneoProjectId: text("kaneo_project_id").notNull(),
      enabled: boolean("enabled").notNull().default(false),
      intakeLabel: text("intake_label").notNull().default("agent-ready"),
      intakeAssignee: text("intake_assignee"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.kaneoProjectId] }),
      index("github_agent_intake_configs_project_fk_idx").on(
        table.kaneoProjectId,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Founder-approved task handoffs into GitHub issues watched by unmodified Orchestrator (#12).
 */
export const githubAgentIntakeRuns = quillsSchema
  .table(
    "github_agent_intake_runs",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("agent_intake_run")("id").notNull(),
      kaneoTaskId: text("kaneo_task_id").notNull(),
      idempotencyKey: text("idempotency_key").notNull(),
      githubIssueNumber: integer("github_issue_number"),
      githubPrNumber: integer("github_pr_number"),
      githubPrUrl: text("github_pr_url"),
      status: text("status").notNull().default("awaiting_runner"),
      approvedByPrincipalId: typeIdColumnNullable("principal")(
        "approved_by_principal_id",
      ),
      approvedAt: timestamp("approved_at", { withTimezone: true })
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
        name: "github_agent_intake_runs_approved_by_fk",
        columns: [table.workspaceId, table.approvedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "github_agent_intake_runs_status_check",
        sql`${table.status} IN ('awaiting_runner', 'pr_opened', 'merged', 'canceled', 'failed')`,
      ),
      uniqueIndex("github_agent_intake_runs_idempotency_unique").on(
        table.workspaceId,
        table.kaneoTaskId,
        table.idempotencyKey,
      ),
      uniqueIndex("github_agent_intake_runs_active_task_unique")
        .on(table.workspaceId, table.kaneoTaskId)
        .where(sql`${table.status} IN ('awaiting_runner', 'pr_opened')`),
      index("github_agent_intake_runs_task_fk_idx").on(table.kaneoTaskId),
      index("github_agent_intake_runs_approved_by_fk_idx")
        .on(table.workspaceId, table.approvedByPrincipalId)
        .where(sql`${table.approvedByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type GithubAgentIntakeConfig =
  typeof githubAgentIntakeConfigs.$inferSelect;
export type GithubAgentIntakeRun = typeof githubAgentIntakeRuns.$inferSelect;
