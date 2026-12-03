import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  workflowVersions,
  workflows,
} from "../../database/quills/schema/workflows";
import { defineQuillsRoute } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { checkOrder, positionCase } from "../feedback/id-sets";
import { someField } from "../feedback/schemas";
import { conflict, notFound } from "../support/conversation-model";
import {
  actingPrincipal,
  actorsOf,
  checkReferences,
  findWorkflow,
  graphInput,
  TRIGGERS,
  view,
  workflowOut,
  writeVersion,
  type WorkflowGraph,
} from "./model";

// Workflow configuration. Every route needs manage_settings. Each save that changes what a
// workflow does, and each publish, writes a version by the caller: the newest version's
// author is the teammate the live workflow acts as (see model.ts actingPrincipal).

export const workflowParams = z.object({
  workflowId: flexibleToTypeIdSchema("workflow").openapi({
    description: "The workflow ID. A deleted workflow is not found.",
    example: "workflow_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const notFoundText =
  "The workflow does not exist or is deleted, or a teammate, team or tag that an action names is not in this workspace";
const name = z.string().trim().min(1).max(120);
const triggerType = z.enum(TRIGGERS);
const nameDescription = "The workflow's display name.";
const triggerDescription =
  "The event that starts the workflow. `conversation.status_changed`, `conversation.assigned`, `conversation.priority_changed`, `conversation.attribute_changed` and `conversation.tags_changed`: the conversation's status, assignment, priority, a custom attribute or its tags changed. `message.created`: a new message. `message.note_created`: a new private note. Changes that a workflow run or a scheduled sweep makes never start a run.";
const graphDescription = "The workflow's steps and the edges between them.";
const loadMembers = ({ workspaceId }: { workspaceId: string }) =>
  memberUserIds(workspaceId);
const workflowEvent =
  (
    type:
      | "workflow.updated"
      | "workflow.deleted"
      | "workflow.published"
      | "workflow.paused",
  ) =>
  ({ params }: { params: { workflowId: string } }, result: object) =>
    (!("changed" in result) || result.changed === true) && {
      type,
      entityType: "workflow" as const,
      entityId: params.workflowId,
    };

/** JSON with sorted keys: stored jsonb and request bodies order keys differently. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : v,
  );

/** A stored graph must still validate before it can go live or come back from history. */
function validGraph(raw: unknown) {
  const parsed = graphInput.safeParse(raw);
  if (!parsed.success)
    throw conflict("The stored graph is not valid; save the workflow again");
  return parsed.data;
}

const list = defineQuillsRoute({
  method: "get",
  path: "/automation/workflows",
  operationId: "listQuillsWorkflows",
  summary: "List workflows",
  description:
    "Lists the workspace's workflows in run order (`sortOrder`, then creation time), up to 200. Deleted workflows are left out. Not paginated. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    workflows: z.array(workflowOut).openapi({
      description:
        "The workflows that are not deleted, in run order (sort order, then creation time), at most 200",
    }),
  }),
  responseDescription: "The workflows in run order",
  handler: async ({ db }) => {
    // ponytail: the first 200 workflows; page this list if workspaces build more.
    const rows = await db
      .select()
      .from(workflows)
      .where(isNull(workflows.deletedAt))
      .orderBy(asc(workflows.sortOrder), asc(workflows.createdAt))
      .limit(200);
    const actors = await actorsOf(
      db,
      rows.map((row) => row.id),
    );
    return {
      workflows: rows.map((row) => view(row, actors.get(row.id) ?? null)),
    };
  },
});

const get = defineQuillsRoute({
  method: "get",
  path: "/automation/workflows/{workflowId}",
  operationId: "getQuillsWorkflow",
  summary: "Get a workflow",
  description:
    "Returns one workflow with its graph and the teammate it acts as. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  response: workflowOut,
  responseDescription: "The workflow",
  errors: { 404: "The workflow does not exist or is deleted" },
  handler: async ({ db, params }) => {
    const row = await findWorkflow(db, params.workflowId);
    return view(row, await actingPrincipal(db, row.id));
  },
});

const create = defineQuillsRoute({
  method: "post",
  path: "/automation/workflows",
  operationId: "createQuillsWorkflow",
  summary: "Create a draft workflow",
  description:
    "Creates a `background` workflow in `draft` status at the end of the run order. Every teammate, team and tag that an action names must exist in the workspace. A draft never runs; publish it to make it live. Writes the first version with the caller as its author, so the caller becomes the teammate the workflow acts as. Records a `workflow.created` event. Requires the `manage_settings` and `update` permissions.",
  action: "manage_settings",
  // A version makes the caller the run's actor, and runs change conversations: a key scoped only
  // to manage_settings must not author work that acts with its owner's full role.
  alsoRequires: ["update"],
  body: z.object({
    name: name.openapi({
      description: nameDescription,
      example: "Route billing questions",
    }),
    triggerType: triggerType.openapi({
      description: triggerDescription,
      example: "message.created",
    }),
    graph: graphInput.default({ nodes: [], edges: [] }).openapi({
      description: `${graphDescription} Default: no steps.`,
    }),
  }),
  load: loadMembers,
  response: workflowOut,
  responseDescription: "The created workflow",
  errors: {
    404: "A teammate, team or tag that an action names is not in this workspace",
  },
  event: (_input, result) => ({
    type: "workflow.created",
    entityType: "workflow",
    entityId: result.id,
  }),
  handler: async ({ db, actor, body, loaded }) => {
    await checkReferences(db, loaded, body.graph);
    const [last] = await db
      .select({
        next: sql<number>`coalesce(max(${workflows.sortOrder}) + 1, 0)::int`,
      })
      .from(workflows)
      .where(isNull(workflows.deletedAt));
    const [row] = await db
      .insert(workflows)
      .values({
        name: body.name,
        // Every run is a background run: no customer-facing journey steps are ported.
        class: "background",
        status: "draft",
        triggerType: body.triggerType,
        graph: body.graph as Record<string, unknown>,
        sortOrder: last?.next ?? 0,
        createdBy: actor.principalId,
      })
      .returning();
    await writeVersion(db, row!, actor.principalId);
    return view(row!, actor.principalId);
  },
});

const update = defineQuillsRoute({
  method: "patch",
  path: "/automation/workflows/{workflowId}",
  operationId: "updateQuillsWorkflow",
  summary: "Update a workflow",
  description:
    "Changes the fields sent; the status does not change. A request that changes nothing writes nothing and returns `changed: false`. A change writes a version with the caller as its author, so a live workflow then acts as the caller: an edit never runs with another teammate's permissions. Records a `workflow.updated` event when something changed. Requires the `manage_settings` and `update` permissions.",
  action: "manage_settings",
  // A version makes the caller the run's actor, and runs change conversations: a key scoped only
  // to manage_settings must not author work that acts with its owner's full role.
  alsoRequires: ["update"],
  params: workflowParams,
  body: z
    .object({
      name: name.optional().openapi({
        description: `${nameDescription} Leave it out to keep the current name.`,
        example: "Route billing questions",
      }),
      triggerType: triggerType.optional().openapi({
        description: `${triggerDescription} Leave it out to keep the current trigger.`,
        example: "message.created",
      }),
      graph: graphInput.optional().openapi({
        description: `${graphDescription} Replaces the whole graph. Leave it out to keep the current graph.`,
      }),
    })
    .refine(someField, "Change at least one field"),
  load: loadMembers,
  response: workflowOut.extend({
    changed: z.boolean().openapi({
      description:
        "True when the request changed the name, trigger or graph; false when it matched the stored workflow.",
      example: true,
    }),
  }),
  responseDescription: "The workflow and whether it changed",
  errors: {
    404: notFoundText,
    409: "The workflow cannot change this way",
  },
  event: workflowEvent("workflow.updated"),
  handler: async ({ db, actor, params, body, loaded }) => {
    const current = await findWorkflow(db, params.workflowId, true);
    if (body.graph) await checkReferences(db, loaded, body.graph);
    const next = {
      name: body.name ?? current.name,
      triggerType: body.triggerType ?? current.triggerType,
      graph: (body.graph ?? current.graph) as Record<string, unknown>,
    };
    const changed =
      next.name !== current.name ||
      next.triggerType !== current.triggerType ||
      stable(next.graph) !== stable(current.graph);
    if (!changed)
      return {
        ...view(current, await actingPrincipal(db, current.id)),
        changed,
      };
    const [row] = await db
      .update(workflows)
      .set({
        name: next.name,
        triggerType: next.triggerType,
        graph: next.graph,
        updatedAt: new Date(),
      })
      .where(eq(workflows.id, current.id))
      .returning();
    await writeVersion(db, row!, actor.principalId);
    return { ...view(row!, actor.principalId), changed };
  },
});

const remove = defineQuillsRoute({
  method: "delete",
  path: "/automation/workflows/{workflowId}",
  operationId: "deleteQuillsWorkflow",
  summary: "Delete a workflow",
  description:
    "Soft-deletes the workflow: it stops running, leaves the lists and can no longer be read, while its runs and versions stay. Records a `workflow.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  response: z.object({
    id: z.string().openapi({
      description: "The deleted workflow's ID.",
      example: "workflow_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  responseDescription: "The deleted workflow",
  errors: { 404: "The workflow does not exist or is already deleted" },
  event: workflowEvent("workflow.deleted"),
  handler: async ({ db, params }) => {
    const current = await findWorkflow(db, params.workflowId, true);
    await db
      .update(workflows)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(workflows.id, current.id));
    return { id: current.id };
  },
});

const reorder = defineQuillsRoute({
  method: "put",
  path: "/automation/workflows/order",
  operationId: "reorderQuillsWorkflows",
  summary: "Reorder all workflows",
  description:
    "Sets the run order of every workflow that is not deleted. Send each workflow ID once, in the new order; runs that one event starts are queued in this order. A partial or stale list changes nothing. Records a `workflow.reordered` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    workflowIds: z
      .array(flexibleToTypeIdSchema("workflow"))
      .min(1)
      .max(200)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Each ID can appear only once",
      )
      .openapi({
        description:
          "Every workflow that is not deleted, first to last, each ID once.",
        example: [
          "workflow_01m8rxfrbhfzr9r837k90wcggm",
          "workflow_01m8rxfrbhfzr9r83a29m5ke14",
        ],
      }),
  }),
  response: z.object({
    workflowIds: z.array(z.string()).openapi({
      description: "The workflow IDs in their new run order.",
      example: [
        "workflow_01m8rxfrbhfzr9r837k90wcggm",
        "workflow_01m8rxfrbhfzr9r83a29m5ke14",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "An ID does not name a workflow of this workspace that is not deleted",
    409: "The list leaves out a workflow that is not deleted",
  },
  event: ({ workspaceId, body }) => ({
    type: "workflow.reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.workflowIds.length) },
  }),
  handler: async ({ db, body: { workflowIds } }) => {
    const rows = await db
      .select({ id: workflows.id })
      .from(workflows)
      .where(isNull(workflows.deletedAt))
      .orderBy(asc(workflows.id))
      .for("update");
    checkOrder(
      workflowIds,
      rows.map((row) => row.id),
    );
    await db
      .update(workflows)
      .set({ sortOrder: positionCase(workflows.id, workflowIds) })
      .where(inArray(workflows.id, workflowIds));
    return { workflowIds };
  },
});

const publish = defineQuillsRoute({
  method: "post",
  path: "/automation/workflows/{workflowId}/publish",
  operationId: "publishQuillsWorkflow",
  summary: "Publish or re-enable a workflow",
  description:
    "Sets the workflow's status to `live`, from `draft` or `paused`, and writes a version with the caller as its author, so the caller becomes the teammate it acts as. The stored trigger must be available, the stored graph must validate, and every teammate, team and tag that an action names must exist. From then on, each matching event queues a run. Each run checks that teammate's current workspace role; a run they may not do fails as denied. Records a `workflow.published` event. Requires the `manage_settings` and `update` permissions.",
  action: "manage_settings",
  // A version makes the caller the run's actor, and runs change conversations: a key scoped only
  // to manage_settings must not author work that acts with its owner's full role.
  alsoRequires: ["update"],
  params: workflowParams,
  load: loadMembers,
  response: workflowOut,
  responseDescription: "The live workflow",
  errors: {
    404: notFoundText,
    409: "The workflow's trigger is not available, or its stored graph no longer validates; save the workflow again",
  },
  event: workflowEvent("workflow.published"),
  handler: async ({ db, actor, params, loaded }) => {
    const current = await findWorkflow(db, params.workflowId, true);
    if (!(TRIGGERS as readonly string[]).includes(current.triggerType))
      throw conflict("The workflow's trigger is not available");
    await checkReferences(db, loaded, validGraph(current.graph));
    const [row] = await db
      .update(workflows)
      .set({ status: "live", updatedAt: new Date() })
      .where(eq(workflows.id, current.id))
      .returning();
    await writeVersion(db, row!, actor.principalId);
    return view(row!, actor.principalId);
  },
});

const pause = defineQuillsRoute({
  method: "post",
  path: "/automation/workflows/{workflowId}/pause",
  operationId: "pauseQuillsWorkflow",
  summary: "Pause a live workflow",
  description:
    "Sets a `live` workflow's status to `paused`. Queued runs that have not started do nothing once it is paused. A workflow that is not live does not change and returns `changed: false`. Records a `workflow.paused` event when the status changed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  response: workflowOut.extend({
    changed: z.boolean().openapi({
      description:
        "True when the workflow was live and is now paused; false when it was not live.",
      example: true,
    }),
  }),
  responseDescription: "The workflow and whether it changed",
  errors: { 404: "The workflow does not exist or is deleted" },
  event: workflowEvent("workflow.paused"),
  handler: async ({ db, params }) => {
    const current = await findWorkflow(db, params.workflowId, true);
    const changed = current.status === "live";
    const [row] = changed
      ? await db
          .update(workflows)
          .set({ status: "paused", updatedAt: new Date() })
          .where(eq(workflows.id, current.id))
          .returning()
      : [current];
    return {
      ...view(row!, await actingPrincipal(db, current.id)),
      changed,
    };
  },
});

const versionOut = z.object({
  id: z.string().openapi({
    description: "The version ID.",
    example: "workflow_version_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
  name: z.string().openapi({
    description: "The workflow's name in this version.",
    example: "Route billing questions",
  }),
  triggerType: z.string().openapi({
    description: "The workflow's trigger in this version.",
    example: "message.created",
  }),
  nodeCount: z.number().openapi({
    description: "The number of steps in this version's graph.",
    example: 4,
  }),
  edgeCount: z.number().openapi({
    description: "The number of edges in this version's graph.",
    example: 3,
  }),
  createdBy: z.string().nullable().openapi({
    description:
      "The teammate principal who saved this version. Null when that principal no longer exists.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  createdByName: z.string().nullable().openapi({
    description:
      "The display name of the teammate who saved this version. Null when unknown.",
    example: "Jane Cooper",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the version was saved.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const count = (graph: unknown, key: "nodes" | "edges") => {
  const items = (graph as Record<string, unknown> | null)?.[key];
  return Array.isArray(items) ? items.length : 0;
};

const versions = defineQuillsRoute({
  method: "get",
  path: "/automation/workflows/{workflowId}/versions",
  operationId: "listQuillsWorkflowVersions",
  summary: "List a workflow's versions",
  description:
    "Lists the workflow's saved versions, newest first. The newest 50 versions of each workflow are kept. Creating, changing, publishing and restoring a workflow each write a version. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: workflowParams,
  response: z.object({
    versions: z
      .array(versionOut)
      .openapi({ description: "The versions, newest first." }),
  }),
  responseDescription: "The versions",
  errors: { 404: "The workflow does not exist or is deleted" },
  handler: async ({ db, params }) => {
    const row = await findWorkflow(db, params.workflowId);
    const rows = await db
      .select({
        id: workflowVersions.id,
        name: workflowVersions.name,
        triggerType: workflowVersions.triggerType,
        graph: workflowVersions.graph,
        createdBy: workflowVersions.createdBy,
        createdByName: principal.displayName,
        createdAt: workflowVersions.createdAt,
      })
      .from(workflowVersions)
      .leftJoin(principal, eq(principal.id, workflowVersions.createdBy))
      .where(eq(workflowVersions.workflowId, row.id))
      .orderBy(desc(workflowVersions.createdAt), desc(workflowVersions.id))
      .limit(50);
    return {
      versions: rows.map(({ graph, ...version }) => ({
        ...version,
        nodeCount: count(graph, "nodes"),
        edgeCount: count(graph, "edges"),
      })),
    };
  },
});

const restore = defineQuillsRoute({
  method: "post",
  path: "/automation/workflows/{workflowId}/versions/{versionId}/restore",
  operationId: "restoreQuillsWorkflowVersion",
  summary: "Restore a workflow version",
  description:
    "Copies the version's name, trigger and graph back onto the workflow and writes a new version with the caller as its author, so the caller becomes the teammate the workflow acts as. The status does not change, so a live workflow runs the restored graph from then on. Records a `workflow.version_restored` event. Requires the `manage_settings` and `update` permissions.",
  action: "manage_settings",
  // A version makes the caller the run's actor, and runs change conversations: a key scoped only
  // to manage_settings must not author work that acts with its owner's full role.
  alsoRequires: ["update"],
  params: workflowParams.extend({
    versionId: flexibleToTypeIdSchema("workflow_version").openapi({
      description: "The ID of a version of this workflow.",
      example: "workflow_version_01m8rxfrbhfzr9r83t8d2n37cb",
    }),
  }),
  load: loadMembers,
  response: workflowOut,
  responseDescription: "The restored workflow",
  errors: {
    404: "The workflow does not exist or is deleted, the version does not belong to it, or a teammate, team or tag that an action names is not in this workspace",
    409: "The version's trigger is not available, or its graph no longer validates",
  },
  event: ({ params }) => ({
    type: "workflow.version_restored",
    entityType: "workflow",
    entityId: params.workflowId,
    payload: { versionId: params.versionId },
  }),
  handler: async ({ db, actor, params, loaded }) => {
    const current = await findWorkflow(db, params.workflowId, true);
    const [version] = await db
      .select()
      .from(workflowVersions)
      .where(
        and(
          eq(workflowVersions.id, params.versionId),
          eq(workflowVersions.workflowId, current.id),
        ),
      );
    if (!version) throw notFound("Version");
    const trigger = triggerType.safeParse(version.triggerType);
    if (!trigger.success)
      throw conflict("The version's trigger is not available");
    const graph: WorkflowGraph = validGraph(version.graph);
    await checkReferences(db, loaded, graph);
    const [row] = await db
      .update(workflows)
      .set({
        name: version.name,
        triggerType: trigger.data,
        graph: graph as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(workflows.id, current.id))
      .returning();
    await writeVersion(db, row!, actor.principalId);
    return view(row!, actor.principalId);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorder)
  .openapi(...list)
  .openapi(...get)
  .openapi(...create)
  .openapi(...update)
  .openapi(...remove)
  .openapi(...publish)
  .openapi(...pause)
  .openapi(...versions)
  .openapi(...restore);
