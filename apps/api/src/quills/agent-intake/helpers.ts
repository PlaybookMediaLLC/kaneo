// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  githubAgentIntakeConfigs,
  githubAgentIntakeRuns,
} from "../../database/quills/schema/agent-intake";
import { boards } from "../../database/quills/schema/boards";
import { postTasks } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import type { Database } from "../framework/define-route";
import type { AgentIntakeTaskSnapshot } from "../framework/platform-writes";
import { publicReleasePostFilter } from "../integrations/work-item-graph";
import { responseTimestamp, z } from "../../openapi";
import { buildAgentIntakeBrief } from "./brief";

export const AGENT_INTAKE_STATUSES = [
  "awaiting_runner",
  "pr_opened",
  "merged",
  "canceled",
  "failed",
] as const;

export const ACTIVE_STATUSES = ["awaiting_runner", "pr_opened"] as const;

export const configSchema = z.object({
  projectId: z.string(),
  enabled: z.boolean(),
  intakeLabel: z.string(),
  intakeAssignee: z.string().nullable(),
  configured: z.boolean(),
  githubConnected: z.boolean(),
  repositoryOwner: z.string().nullable(),
  repositoryName: z.string().nullable(),
});

export const runSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  idempotencyKey: z.string(),
  githubIssueNumber: z.number().int().nullable(),
  githubPrNumber: z.number().int().nullable(),
  githubPrUrl: z.string().nullable(),
  status: z.enum(AGENT_INTAKE_STATUSES),
  approvedByPrincipalId: z.string().nullable(),
  approvedAt: responseTimestamp,
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const record = error as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}

export function mapRun(row: typeof githubAgentIntakeRuns.$inferSelect) {
  return {
    id: row.id,
    taskId: row.kaneoTaskId,
    idempotencyKey: row.idempotencyKey,
    githubIssueNumber: row.githubIssueNumber,
    githubPrNumber: row.githubPrNumber,
    githubPrUrl: row.githubPrUrl,
    status: row.status as (typeof AGENT_INTAKE_STATUSES)[number],
    approvedByPrincipalId: row.approvedByPrincipalId,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function assertNoActiveRunAndLoadConfig(
  db: Database,
  task: AgentIntakeTaskSnapshot,
) {
  const [activeRun] = await db
    .select({ id: githubAgentIntakeRuns.id })
    .from(githubAgentIntakeRuns)
    .where(
      and(
        eq(githubAgentIntakeRuns.kaneoTaskId, task.id),
        inArray(githubAgentIntakeRuns.status, [...ACTIVE_STATUSES]),
      ),
    )
    .limit(1);
  if (activeRun) {
    throw new HTTPException(409, {
      message: "An active agent intake run already exists for this task",
    });
  }
  const [config] = await db
    .select()
    .from(githubAgentIntakeConfigs)
    .where(eq(githubAgentIntakeConfigs.kaneoProjectId, task.projectId))
    .limit(1);
  if (!config?.enabled) {
    throw new HTTPException(409, {
      message: "GitHub agent intake is not enabled for this project",
    });
  }
  if (!task.github?.verified) {
    throw new HTTPException(409, {
      message: "Project does not have a verified GitHub integration",
    });
  }
  return { config, github: task.github };
}

export async function prepareTriggerIntake(
  db: Database,
  task: AgentIntakeTaskSnapshot | null,
  body: { idempotencyKey: string; extraContext?: string | null },
) {
  if (!task) throw new HTTPException(404, { message: "Task not found" });

  const [existingByKey] = await db
    .select()
    .from(githubAgentIntakeRuns)
    .where(
      and(
        eq(githubAgentIntakeRuns.kaneoTaskId, task.id),
        eq(githubAgentIntakeRuns.idempotencyKey, body.idempotencyKey),
      ),
    )
    .limit(1);
  if (existingByKey) {
    return { kind: "replay" as const, run: mapRun(existingByKey) };
  }

  const { config, github } = await assertNoActiveRunAndLoadConfig(db, task);
  const publicPosts = await db
    .select({
      title: posts.title,
      boardName: boards.name,
      voteCount: posts.voteCount,
    })
    .from(postTasks)
    .innerJoin(posts, eq(posts.id, postTasks.postId))
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .where(and(eq(postTasks.taskId, task.id), publicReleasePostFilter()))
    .limit(20);

  const taskKey = task.number ? `${task.projectSlug}-${task.number}` : null;
  return {
    kind: "dispatch" as const,
    task,
    github,
    intakeLabel: config.intakeLabel,
    intakeAssignee: config.intakeAssignee,
    brief: buildAgentIntakeBrief({
      taskKey,
      taskTitle: task.title,
      taskDescription: task.description,
      publicPosts,
      extraContext: body.extraContext,
    }),
  };
}
