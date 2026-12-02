import { and, desc, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  githubAgentIntakeConfigs,
  githubAgentIntakeRuns,
} from "../../database/quills/schema/agent-intake";
import { defineQuillsRoute } from "../framework/define-route";
import { taskProjectId } from "../framework/platform-reads";
import {
  cancelGitHubAgentIntake,
  dispatchGitHubAgentIntake,
  loadProjectGithubIntegration,
  loadTaskForAgentIntake,
} from "../framework/platform-writes";
import { AGENT_INTAKE_LABEL_RE, GITHUB_LOGIN_RE } from "./brief";
import {
  ACTIVE_STATUSES,
  configSchema,
  mapRun,
  prepareTriggerIntake,
  runSchema,
} from "./helpers";

const projectParams = z.object({
  projectId: z.string().trim().min(1).max(200),
});

const taskParams = z.object({
  taskId: z.string().trim().min(1).max(200),
});

const getConfig = defineQuillsRoute({
  method: "get",
  path: "/agent-intake/projects/{projectId}",
  operationId: "getQuillsAgentIntakeConfig",
  summary: "Get optional GitHub agent intake configuration for a project",
  action: "read",
  native: { project: ["read"] },
  params: projectParams,
  project: ({ params }) => params.projectId,
  load: ({ workspaceId, params }) =>
    loadProjectGithubIntegration(workspaceId, params.projectId),
  response: configSchema,
  responseDescription: "Project GitHub agent intake configuration",
  errors: { 404: "Project not found" },
  handler: async ({ db, params, loaded: github }) => {
    const [row] = await db
      .select()
      .from(githubAgentIntakeConfigs)
      .where(eq(githubAgentIntakeConfigs.kaneoProjectId, params.projectId))
      .limit(1);
    return {
      projectId: params.projectId,
      enabled: row?.enabled ?? false,
      intakeLabel: row?.intakeLabel ?? "agent-ready",
      intakeAssignee: row?.intakeAssignee ?? null,
      configured: Boolean(row),
      githubConnected: Boolean(github?.verified),
      repositoryOwner: github?.verified ? github.config.repositoryOwner : null,
      repositoryName: github?.verified ? github.config.repositoryName : null,
    };
  },
});

const updateConfig = defineQuillsRoute({
  method: "put",
  path: "/agent-intake/projects/{projectId}",
  operationId: "updateQuillsAgentIntakeConfig",
  summary: "Configure optional GitHub agent intake settings for a project",
  action: "manage_settings",
  native: { project: ["update"] },
  params: projectParams,
  project: ({ params }) => params.projectId,
  body: z.object({
    enabled: z.boolean(),
    intakeLabel: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .regex(AGENT_INTAKE_LABEL_RE, "Label must use 1-50 safe characters"),
    intakeAssignee: z
      .string()
      .trim()
      .regex(GITHUB_LOGIN_RE, "Invalid GitHub username")
      .nullable()
      .optional(),
  }),
  load: ({ workspaceId, params }) =>
    loadProjectGithubIntegration(workspaceId, params.projectId),
  response: configSchema,
  responseDescription: "Updated project GitHub agent intake configuration",
  errors: { 404: "Project not found" },
  event: ({ params }, result) => ({
    type: "agent_intake.config_updated",
    entityType: "agent_intake_config",
    entityId: params.projectId,
    payload: {
      enabled: String(result.enabled),
      intakeLabel: result.intakeLabel,
    },
  }),
  handler: async ({ db, params, body, loaded: github }) => {
    const now = new Date();
    const intakeAssignee = body.intakeAssignee ?? null;
    const [saved] = await db
      .insert(githubAgentIntakeConfigs)
      .values({
        kaneoProjectId: params.projectId,
        enabled: body.enabled,
        intakeLabel: body.intakeLabel,
        intakeAssignee,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          githubAgentIntakeConfigs.workspaceId,
          githubAgentIntakeConfigs.kaneoProjectId,
        ],
        set: {
          enabled: body.enabled,
          intakeLabel: body.intakeLabel,
          intakeAssignee,
          updatedAt: now,
        },
      })
      .returning();
    return {
      projectId: params.projectId,
      enabled: saved!.enabled,
      intakeLabel: saved!.intakeLabel,
      intakeAssignee: saved!.intakeAssignee,
      configured: true,
      githubConnected: Boolean(github?.verified),
      repositoryOwner: github?.verified ? github.config.repositoryOwner : null,
      repositoryName: github?.verified ? github.config.repositoryName : null,
    };
  },
});

const listTaskRuns = defineQuillsRoute({
  method: "get",
  path: "/agent-intake/tasks/{taskId}",
  operationId: "listQuillsTaskAgentIntakeRuns",
  summary: "List GitHub agent intake runs for a task",
  action: "read",
  native: { task: ["read"] },
  params: taskParams,
  project: ({ workspaceId, params }) =>
    taskProjectId(workspaceId, params.taskId),
  response: z.object({ items: z.array(runSchema) }),
  responseDescription: "Agent intake runs for this task",
  errors: { 404: "Task not found" },
  handler: async ({ db, params }) => {
    const rows = await db
      .select()
      .from(githubAgentIntakeRuns)
      .where(eq(githubAgentIntakeRuns.kaneoTaskId, params.taskId))
      .orderBy(
        desc(githubAgentIntakeRuns.createdAt),
        desc(githubAgentIntakeRuns.id),
      )
      .limit(50);
    return { items: rows.map(mapRun) };
  },
});

const triggerTaskIntake = defineQuillsRoute({
  method: "post",
  path: "/agent-intake/tasks/{taskId}",
  operationId: "triggerQuillsTaskAgentIntake",
  summary:
    "Approve and hand off a task into the project's GitHub issue intake queue",
  action: "update",
  native: { task: ["update"] },
  sessionOnly: true,
  params: taskParams,
  project: ({ workspaceId, params }) =>
    taskProjectId(workspaceId, params.taskId),
  body: z.object({
    idempotencyKey: z.string().trim().min(1).max(120),
    extraContext: z.string().trim().max(4000).nullable().optional(),
  }),
  load: ({ workspaceId, params }) =>
    loadTaskForAgentIntake(workspaceId, params.taskId),
  prepare: ({ db, body, loaded }) => prepareTriggerIntake(db, loaded, body),
  call: async (prepared) => {
    if (prepared.kind === "replay") {
      return { kind: "replay" as const, run: prepared.run };
    }
    const dispatched = await dispatchGitHubAgentIntake({
      integrationId: prepared.github.integrationId,
      config: prepared.github.config,
      taskId: prepared.task.id,
      taskTitle: prepared.task.title,
      taskDescription: prepared.task.description,
      intakeLabel: prepared.intakeLabel,
      intakeAssignee: prepared.intakeAssignee,
      brief: prepared.brief,
    });
    return { kind: "dispatched" as const, dispatched };
  },
  response: z.object({
    run: runSchema,
    created: z.boolean(),
    reusedExistingIssue: z.boolean(),
    assigneeWarning: z.string().nullable(),
  }),
  responseDescription: "Created or replayed GitHub agent intake run",
  errors: {
    404: "Task not found",
    409: "Intake not enabled, GitHub not connected, or an active run already exists",
  },
  event: ({ params }, result) => ({
    type: "agent_intake.triggered",
    entityType: "agent_intake_run",
    entityId: result.run.id,
    payload: {
      taskId: params.taskId,
      created: String(result.created),
      status: result.run.status,
    },
  }),
  handler: async ({ db, actor, params, body, called }) => {
    if (called.kind === "replay") {
      return {
        run: called.run,
        created: false,
        reusedExistingIssue: true,
        assigneeWarning: null,
      };
    }
    const now = new Date();
    const [inserted] = await db
      .insert(githubAgentIntakeRuns)
      .values({
        kaneoTaskId: params.taskId,
        idempotencyKey: body.idempotencyKey,
        githubIssueNumber: called.dispatched.issueNumber,
        status: "awaiting_runner",
        approvedByPrincipalId: actor.principalId,
        approvedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted) {
      return {
        run: mapRun(inserted),
        created: true,
        reusedExistingIssue: called.dispatched.reusedExistingIssue,
        assigneeWarning: called.dispatched.assigneeWarning,
      };
    }
    const [existing] = await db
      .select()
      .from(githubAgentIntakeRuns)
      .where(
        and(
          eq(githubAgentIntakeRuns.kaneoTaskId, params.taskId),
          eq(githubAgentIntakeRuns.idempotencyKey, body.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing) {
      return {
        run: mapRun(existing),
        created: false,
        reusedExistingIssue: called.dispatched.reusedExistingIssue,
        assigneeWarning: called.dispatched.assigneeWarning,
      };
    }
    throw new HTTPException(409, {
      message: "An active agent intake run already exists for this task",
    });
  },
});

const cancelTaskIntake = defineQuillsRoute({
  method: "delete",
  path: "/agent-intake/tasks/{taskId}",
  operationId: "cancelQuillsTaskAgentIntake",
  summary: "Cancel an active GitHub agent intake run for a task",
  action: "update",
  native: { task: ["update"] },
  sessionOnly: true,
  params: taskParams,
  project: ({ workspaceId, params }) =>
    taskProjectId(workspaceId, params.taskId),
  load: ({ workspaceId, params }) =>
    loadTaskForAgentIntake(workspaceId, params.taskId),
  prepare: async ({ db, params, loaded: task }) => {
    if (!task) throw new HTTPException(404, { message: "Task not found" });
    const [activeRun] = await db
      .select()
      .from(githubAgentIntakeRuns)
      .where(
        and(
          eq(githubAgentIntakeRuns.kaneoTaskId, params.taskId),
          inArray(githubAgentIntakeRuns.status, [...ACTIVE_STATUSES]),
        ),
      )
      .limit(1);
    if (!activeRun) {
      throw new HTTPException(404, {
        message: "No active agent intake run for this task",
      });
    }
    const [config] = await db
      .select()
      .from(githubAgentIntakeConfigs)
      .where(eq(githubAgentIntakeConfigs.kaneoProjectId, task.projectId))
      .limit(1);
    return {
      runId: activeRun.id,
      issueNumber: activeRun.githubIssueNumber,
      intakeLabel: config?.intakeLabel ?? "agent-ready",
      intakeAssignee: config?.intakeAssignee ?? null,
      github: task.github,
    };
  },
  call: async (prepared) => {
    if (prepared.issueNumber && prepared.github?.verified) {
      await cancelGitHubAgentIntake({
        config: prepared.github.config,
        issueNumber: prepared.issueNumber,
        intakeLabel: prepared.intakeLabel,
        intakeAssignee: prepared.intakeAssignee,
      });
    }
    return { runId: prepared.runId };
  },
  response: z.object({ run: runSchema }),
  responseDescription: "Canceled GitHub agent intake run",
  errors: {
    404: "Task or active agent intake run not found",
    409: "Agent intake run is no longer active",
  },
  event: ({ params }, result) => ({
    type: "agent_intake.canceled",
    entityType: "agent_intake_run",
    entityId: result.run.id,
    payload: { taskId: params.taskId, status: result.run.status },
  }),
  handler: async ({ db, called }) => {
    const [updated] = await db
      .update(githubAgentIntakeRuns)
      .set({ status: "canceled", updatedAt: new Date() })
      .where(
        and(
          eq(githubAgentIntakeRuns.id, called.runId),
          inArray(githubAgentIntakeRuns.status, [...ACTIVE_STATUSES]),
        ),
      )
      .returning();
    if (!updated) {
      throw new HTTPException(409, {
        message: "Agent intake run is no longer active",
      });
    }
    return { run: mapRun(updated) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getConfig)
  .openapi(...updateConfig)
  .openapi(...listTaskRuns)
  .openapi(...triggerTaskIntake)
  .openapi(...cancelTaskIntake);
