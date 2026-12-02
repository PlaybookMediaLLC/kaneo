import { and, asc, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  workflowRunEvents,
  workflowRuns,
  workflows,
} from "../../database/quills/schema/workflows";
import { defineQuillsRoute } from "../framework/define-route";
import {
  conflict,
  findConversation,
  notFound,
} from "../support/conversation-model";
import { walk } from "./graph";
import { actionOut, findWorkflow, loadContext } from "./model";
import { workflowParams } from "./workflows";

// Runs: the manual run, the dry-run preview and the reporting reads.

const conversationId = flexibleToTypeIdSchema("conversation").openapi({
  description: "The conversation to run the workflow on.",
  example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
});
const workflowIdOut = z.string().openapi({
  description: "The workflow ID.",
  example: "workflow_01m8rxfrbhfzr9r837k90wcggm",
});

const runnable = defineQuillsRoute({
  method: "get",
  path: "/automation/runnable-workflows",
  operationId: "listQuillsRunnableWorkflows",
  summary: "List the live workflows a teammate can run on a conversation",
  description:
    "Lists the live workflows in run order, up to 200, for a teammate to pick one to run on a conversation with `runQuillsWorkflowManually`. Requires the `update` permission, like the manual run.",
  action: "update",
  response: z.object({
    workflows: z
      .array(
        z.object({
          id: workflowIdOut,
          name: z.string().openapi({
            description: "The workflow's display name.",
            example: "Route billing questions",
          }),
          triggerType: z.string().openapi({
            description:
              "The event that starts the workflow on its own. A manual run ignores it.",
            example: "message.created",
          }),
        }),
      )
      .openapi({ description: "The live workflows in run order, at most 200" }),
  }),
  responseDescription: "The live workflows in run order",
  handler: async ({ db }) => ({
    workflows: await db
      .select({
        id: workflows.id,
        name: workflows.name,
        triggerType: workflows.triggerType,
      })
      .from(workflows)
      .where(and(eq(workflows.status, "live"), isNull(workflows.deletedAt)))
      .orderBy(asc(workflows.sortOrder), asc(workflows.createdAt))
      .limit(200),
  }),
});

const run = defineQuillsRoute({
  method: "post",
  path: "/automation/workflows/{workflowId}/run",
  operationId: "runQuillsWorkflowManually",
  summary: "Run a live workflow on a conversation",
  description:
    "Queues one run of a live workflow on the conversation, whatever the workflow's trigger, by recording a `workflow.run_requested` event. After commit, the worker walks the graph as the teammate the workflow acts as; conditions still apply, and that teammate's current role decides whether the actions may run. The response does not wait for the run: read `listQuillsWorkflowRuns` for its outcome. Each request queues a separate run. Requires the `update` permission.",
  action: "update",
  params: workflowParams,
  body: z.object({ conversationId }),
  response: z.object({
    workflowId: workflowIdOut,
    conversationId: z.string().openapi({
      description: "The conversation the run will act on.",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
  }),
  responseDescription: "The queued run request",
  errors: {
    404: "The workflow does not exist or is deleted, or the conversation does not exist",
    409: "The workflow is a draft or paused, not live",
  },
  event: ({ params, body }) => ({
    type: "workflow.run_requested",
    entityType: "workflow",
    entityId: params.workflowId,
    payload: { conversationId: body.conversationId },
  }),
  handler: async ({ db, params, body }) => {
    const workflow = await findWorkflow(db, params.workflowId);
    if (workflow.status !== "live") throw conflict("The workflow is not live");
    const conversation = await findConversation(db, body.conversationId);
    return { workflowId: workflow.id, conversationId: conversation.id };
  },
});

const preview = defineQuillsRoute({
  method: "get",
  path: "/automation/workflows/{workflowId}/preview",
  operationId: "previewQuillsWorkflow",
  summary: "Preview a workflow on a conversation",
  description:
    "Walks the stored graph on the conversation as it is now and returns the actions a run would apply. There is no triggering message, so `message.body` and `message.sender` read as null. Nothing changes and nothing is recorded. Works for a workflow in any status. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  query: z.object({ conversationId }),
  response: z.object({
    status: z.enum(["completed", "halted"]).openapi({
      description:
        "`completed`: the walk reached a step with no outgoing edge. `halted`: a condition that did not hold, a branch with no matching path, or a step that no longer validates stopped it; `actions` lists the actions before that point.",
      example: "completed",
    }),
    actions: z.array(actionOut).openapi({
      description: "The actions a run would apply, in order.",
    }),
  }),
  responseDescription: "The actions a run would take",
  errors: {
    404: "The workflow does not exist or is deleted, or the conversation does not exist",
  },
  handler: async ({ db, params, query }) => {
    const workflow = await findWorkflow(db, params.workflowId);
    const conversation = await findConversation(db, query.conversationId);
    return walk(workflow.graph, await loadContext(db, conversation));
  },
});

const runOut = z.object({
  id: z.string().openapi({
    description: "The run ID.",
    example: "workflow_run_01m8rxfrbhfzr9r84qkepvgcsq",
  }),
  state: z.string().openapi({
    description:
      "`done`: the run applied its actions. `interrupted`: the run was denied (the teammate the workflow acts as may not update conversations) or failed; its events say which. An imported run can also be `running` or `waiting`.",
    example: "done",
  }),
  conversationId: z.string().nullable().openapi({
    description:
      "The conversation the run acted on. Null when the run was recorded without one, for example after the conversation was deleted.",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  startedAt: responseTimestamp.openapi({
    description: "When the run started.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  endedAt: nullableResponseTimestamp.openapi({
    description:
      "When the run ended. Null while an imported run has not ended.",
    example: "2026-11-30T14:05:01.000Z",
  }),
});

const runs = defineQuillsRoute({
  method: "get",
  path: "/automation/workflows/{workflowId}/runs",
  operationId: "listQuillsWorkflowRuns",
  summary: "List a workflow's recent runs",
  description:
    "Lists the workflow's most recent runs, newest first, up to `limit`. A run that failed or was denied is `interrupted`; its events name why. A run whose walk applied no actions is not recorded. Not paginated. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description: "The maximum number of runs to return. Default 50.",
      example: 20,
    }),
  }),
  response: z.object({
    runs: z.array(runOut).openapi({ description: "The runs, newest first." }),
  }),
  responseDescription: "The runs",
  errors: { 404: "The workflow does not exist or is deleted" },
  handler: async ({ db, params, query }) => {
    const workflow = await findWorkflow(db, params.workflowId);
    return {
      runs: await db
        .select({
          id: workflowRuns.id,
          state: workflowRuns.state,
          conversationId: workflowRuns.conversationId,
          startedAt: workflowRuns.startedAt,
          endedAt: workflowRuns.endedAt,
        })
        .from(workflowRuns)
        .where(eq(workflowRuns.workflowId, workflow.id))
        .orderBy(desc(workflowRuns.startedAt), desc(workflowRuns.id))
        .limit(query.limit),
    };
  },
});

const timeline = defineQuillsRoute({
  method: "get",
  path: "/automation/runs/{runId}/events",
  operationId: "listQuillsWorkflowRunEvents",
  summary: "List a run's events",
  description:
    "Lists a run's events, oldest first, up to 200: `started`, then one `action:<type>` (the action changed the conversation) or `unchanged:<type>` (the conversation was already that way) per action, then `completed`, `halted` (a later condition stopped it), `denied` or `failed`. A denied or failed run has only `started` and its outcome. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: z.object({
    runId: flexibleToTypeIdSchema("workflow_run").openapi({
      description: "The run ID.",
      example: "workflow_run_01m8rxfrbhfzr9r84qkepvgcsq",
    }),
  }),
  response: z.object({
    events: z
      .array(
        z.object({
          kind: z.string().openapi({
            description:
              "What happened: `started`, `action:<type>`, `unchanged:<type>`, `completed`, `halted`, `denied` or `failed`.",
            example: "action:assign_team",
          }),
          at: responseTimestamp.openapi({
            description: "When it happened.",
            example: "2026-11-30T14:05:00.000Z",
          }),
        }),
      )
      .openapi({ description: "The run's events, oldest first." }),
  }),
  responseDescription: "The run's events",
  errors: { 404: "The run does not exist in this workspace" },
  handler: async ({ db, params }) => {
    const [found] = await db
      .select({ id: workflowRuns.id })
      .from(workflowRuns)
      .where(eq(workflowRuns.id, params.runId));
    if (!found) throw notFound("Run");
    return {
      events: await db
        .select({ kind: workflowRunEvents.kind, at: workflowRunEvents.at })
        .from(workflowRunEvents)
        .where(eq(workflowRunEvents.runId, found.id))
        .orderBy(asc(workflowRunEvents.at), asc(workflowRunEvents.id))
        .limit(200),
    };
  },
});

const effectiveness = defineQuillsRoute({
  method: "get",
  path: "/automation/effectiveness",
  operationId: "getQuillsWorkflowEffectiveness",
  summary: "Count each workflow's runs by outcome",
  description:
    "Counts the runs started in the last `days` days for each workflow that is not deleted, by outcome. Workflows without a recorded run in that window are left out. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    days: z.coerce.number().int().min(1).max(90).default(7).openapi({
      description: "The window, in days back from now. Default 7.",
      example: 30,
    }),
  }),
  response: z.object({
    workflows: z
      .array(
        z.object({
          workflowId: workflowIdOut,
          started: z.number().openapi({
            description: "Recorded runs that started in the window.",
            example: 42,
          }),
          completed: z.number().openapi({
            description:
              "Of those, runs that applied their actions (state `done`).",
            example: 40,
          }),
          interrupted: z.number().openapi({
            description: "Of those, runs that were denied or failed.",
            example: 2,
          }),
        }),
      )
      .openapi({
        description:
          "One entry per workflow that is not deleted and has at least one run that started in the window",
      }),
  }),
  responseDescription: "Run counts per workflow",
  handler: async ({ db, query }) => ({
    workflows: await db
      .select({
        workflowId: workflowRuns.workflowId,
        started: sql<number>`count(*)::int`,
        completed: sql<number>`(count(*) filter (where ${workflowRuns.state} = 'done'))::int`,
        interrupted: sql<number>`(count(*) filter (where ${workflowRuns.state} = 'interrupted'))::int`,
      })
      .from(workflowRuns)
      .innerJoin(workflows, eq(workflows.id, workflowRuns.workflowId))
      .where(
        and(
          isNull(workflows.deletedAt),
          gte(
            workflowRuns.startedAt,
            sql`now() - make_interval(days => ${query.days})`,
          ),
        ),
      )
      .groupBy(workflowRuns.workflowId),
  }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...runnable)
  .openapi(...run)
  .openapi(...preview)
  .openapi(...runs)
  .openapi(...timeline)
  .openapi(...effectiveness);
