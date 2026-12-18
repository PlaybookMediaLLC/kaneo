// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { supportProducts } from "../../database/quills/schema/support-products";
import { and, desc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { responseTimestamp, z } from "../../openapi";
import {
  conversationMessages,
  conversationTagAssignments,
} from "../../database/quills/schema/conversation";
import {
  workflowVersions,
  workflows,
  type Workflow,
} from "../../database/quills/schema/workflows";
import type { Database } from "../framework/define-route";
import type { ConditionContext } from "./graph";
import {
  currentTeammates,
  notFound,
  priorities,
  type Conversation,
} from "../support/conversation-model";
import { resolveLiveTag, resolveTeam } from "../support/conversation-ops";

// The workflow graph: its input and response shapes, the condition evaluator and the walker.
// The walker is pure; the engine (engine.ts) runs the actions it returns.

/** Outbox events that start a live workflow. Each names one conversation: its entity or `payload.conversationId`. */
export const TRIGGERS = [
  "conversation.created",
  "conversation.status_changed",
  "conversation.assigned",
  "conversation.priority_changed",
  "conversation.attribute_changed",
  "conversation.tags_changed",
  "message.created",
  "message.note_created",
  "link.created",
  "link.deleted",
  "link.state_changed",
  "csat.low",
  "webhook.failing",
] as const;

export const FIELDS = [
  "conversation.status",
  "conversation.channel",
  "conversation.priority",
  "conversation.tags",
  "conversation.team",
  "conversation.product",
  "message.body",
  "message.sender",
  "link.relation",
  "link.sourceType",
  "link.targetType",
  "link.externalState",
  "link.syncMode",
] as const;
/** `conversation.attr.<key>` reads a custom attribute of the conversation. */
export const ATTRIBUTE = "conversation.attr.";
const OPS = [
  "eq",
  "neq",
  "contains",
  "not_contains",
  "contains_any",
  "contains_all",
  "gt",
  "gte",
  "lt",
  "lte",
  "includes_any",
  "excludes_all",
  "is_set",
  "is_empty",
] as const;

/** Operators that take a list in `values`; the others take one `value`. */
export const LIST_OPS: ReadonlySet<string> = new Set([
  "contains_any",
  "contains_all",
  "includes_any",
  "excludes_all",
]);
const scalar = z.union([
  z.string().max(500),
  z.number(),
  z.boolean(),
  z.null(),
]);
const fieldDescription =
  "The value the condition reads: `conversation.status`, `conversation.channel`, `conversation.priority`, `conversation.tags` (the conversation's tag IDs), `conversation.team` (the assigned team ID), `conversation.product` (the stable product slug), `message.body` and `message.sender` (the message that triggered the run; null when the event names no message), or `conversation.attr.<key>` for a custom conversation attribute.";
const opDescription =
  "The comparison. `eq` and `neq`: equal or not equal (a number and a numeric string compare as numbers). `contains` and `not_contains`: case-insensitive substring of `value`. `contains_any` and `contains_all`: the text contains any or all of the `values` keywords, case-insensitive. `gt`, `gte`, `lt` and `lte`: numeric comparison. `includes_any` and `excludes_all`: a list field such as `conversation.tags` holds any of, or none of, the `values`. `is_set` and `is_empty`: the field has a value, or is null, empty or missing. A field without a value matches only `is_empty`.";
const valueDescription =
  "The single value to compare with, for every operator except `contains_any`, `contains_all`, `includes_any` and `excludes_all`. Leave it out for `is_set` and `is_empty`.";
const valuesDescription =
  "The list of values to compare with, for `contains_any`, `contains_all`, `includes_any` and `excludes_all` only.";
const leaf = z
  .object({
    field: z
      .union([
        z.enum(FIELDS),
        z
          .string()
          .max(200)
          .refine(
            (f) => f.startsWith(ATTRIBUTE) && f.length > ATTRIBUTE.length,
            "Unknown condition field",
          ),
      ])
      .openapi({ description: fieldDescription, example: "message.body" }),
    op: z
      .enum(OPS)
      .openapi({ description: opDescription, example: "contains_any" }),
    value: scalar
      .optional()
      .openapi({ description: valueDescription, example: "urgent" }),
    /** A list value, for the keyword and set operators. */
    values: z
      .array(z.string().max(200))
      .max(50)
      .optional()
      .openapi({
        description: valuesDescription,
        example: ["refund", "chargeback"],
      }),
  })
  .strict()
  .refine(
    (l) =>
      LIST_OPS.has(l.op) ? l.value === undefined : l.values === undefined,
    "Use `values` with a list operator and `value` with the others",
  );
const allDescription =
  "Conditions that must all hold. Missing or empty: no requirement.";
const anyDescription =
  "Conditions of which at least one must hold. Missing or empty: no requirement.";
const groupOf = <T extends z.ZodType>(child: T) =>
  z
    .object({
      all: z
        .array(child)
        .max(10)
        .optional()
        .openapi({ description: allDescription }),
      any: z
        .array(child)
        .max(10)
        .optional()
        .openapi({ description: anyDescription }),
    })
    .strict();
const conditionDescription =
  "A condition: one comparison (`field`, `op` and `value` or `values`), or a group of comparisons under `all` and `any`, nested at most two levels. Stored conditions that no longer validate never match.";
/** A leaf, or a group two levels deep: the depth is bounded by the schema itself. */
export const conditionInput = z.union([
  leaf,
  groupOf(z.union([leaf, groupOf(leaf)])),
]);

const id = z.string().min(1).max(64);
const principalIdDescription =
  "The teammate principal to assign the conversation to. It must be a current member of the workspace.";
const teamIdDescription =
  "The team to assign the conversation to. It must exist and not be deleted.";
const tagIdDescription =
  "The conversation tag to add. It must exist and not be deleted.";
const priorityDescription =
  "The priority to set: `none`, `low`, `medium`, `high` or `urgent`.";
const secondsDescription =
  "How long to snooze the conversation, in seconds from the moment the run applies the action.";
export const actionInput = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("assign_agent").openapi({
        description: "Assigns the conversation to a teammate.",
      }),
      principalId: flexibleToTypeIdSchema("principal").openapi({
        description: principalIdDescription,
        example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
      }),
    })
    .strict(),
  z
    .object({
      type: z.literal("assign_team").openapi({
        description: "Assigns the conversation to a team.",
      }),
      teamId: flexibleToTypeIdSchema("team").openapi({
        description: teamIdDescription,
        example: "team_01m8rxfrbhfzr9r83a29m5ke14",
      }),
    })
    .strict(),
  z
    .object({
      type: z.literal("add_tag").openapi({
        description: "Adds a tag to the conversation.",
      }),
      tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
        description: tagIdDescription,
        example: "conversation_tag_01m8rxfrbhfzr9r83gw2ecw92z",
      }),
    })
    .strict(),
  z
    .object({
      type: z.literal("set_priority").openapi({
        description: "Sets the conversation's priority.",
      }),
      priority: z
        .enum(priorities)
        .openapi({ description: priorityDescription, example: "high" }),
    })
    .strict(),
  z
    .object({
      type: z.literal("snooze").openapi({
        description: "Snoozes the conversation.",
      }),
      seconds: z
        .number()
        .int()
        .min(60)
        .max(90 * 24 * 3600)
        .openapi({ description: secondsDescription, example: 3600 }),
    })
    .strict(),
  z
    .object({
      type: z.literal("close").openapi({
        description:
          "Closes the conversation. When a required-to-close attribute is empty, the run fails and none of its actions apply.",
      }),
    })
    .strict(),
  z
    .object({
      type: z.literal("reopen").openapi({
        description: "Sets the conversation's status to open.",
      }),
    })
    .strict(),
]);
export type WorkflowAction = z.output<typeof actionInput>;

const stepIdDescription =
  "The step's ID, unique within the graph. Edges name steps by this ID.";
const stepId = id.openapi({
  description: stepIdDescription,
  example: "assign-billing",
});
const branchKeyDescription =
  "The path's key, unique within its branch step. An edge leaving the branch step names it in `branch`.";
const branchesDescription =
  "The paths of a branch step, checked in order. The run follows the edge of the first path whose condition holds; when none holds, the run stops.";
const node = z.discriminatedUnion("type", [
  z
    .object({
      id: stepId,
      type: z.literal("trigger").openapi({
        description: "The entry step. Every run starts here.",
      }),
    })
    .strict(),
  z
    .object({
      id: stepId,
      type: z.literal("action").openapi({
        description: "A step that applies `action` and moves on.",
      }),
      action: actionInput.openapi({ description: "The action to apply." }),
    })
    .strict(),
  z
    .object({
      id: stepId,
      type: z.literal("condition").openapi({
        description:
          "A step that stops the run unless `condition` holds. Actions already applied stay.",
      }),
      condition: conditionInput.openapi({
        description: conditionDescription,
      }),
    })
    .strict(),
  z
    .object({
      id: stepId,
      type: z.literal("branch").openapi({
        description: "A step that picks one of several paths.",
      }),
      branches: z
        .array(
          z
            .object({
              key: id.openapi({
                description: branchKeyDescription,
                example: "billing",
              }),
              condition: conditionInput.openapi({
                description: conditionDescription,
              }),
            })
            .strict(),
        )
        .min(1)
        .max(10)
        .openapi({ description: branchesDescription }),
    })
    .strict(),
]);
const edgeFromDescription = "The ID of the step the edge leaves.";
const edgeToDescription = "The ID of the step the edge leads to.";
const edgeBranchDescription =
  "The key of the branch path this edge follows, for an edge that leaves a branch step. Leave it out for every other step.";
const edge = z
  .object({
    from: id.openapi({
      description: edgeFromDescription,
      example: "trigger",
    }),
    to: id.openapi({
      description: edgeToDescription,
      example: "assign-billing",
    }),
    branch: id
      .optional()
      .openapi({ description: edgeBranchDescription, example: "billing" }),
  })
  .strict();

/** Rejects what the walker can never use: duplicate step IDs, edges to missing steps, undeclared branch keys. */
const nodesDescription =
  "The steps. A run starts at the `trigger` step and follows one edge at a time until no edge leads on or a step stops it. Reaching a step a second time ends the run.";
const edgesDescription =
  "The connections between steps. A step without an outgoing edge ends the run.";
export const graphInput = z
  .object({
    nodes: z.array(node).max(100).openapi({ description: nodesDescription }),
    edges: z.array(edge).max(200).openapi({ description: edgesDescription }),
  })
  .strict()
  .superRefine((graph, ctx) => {
    if (JSON.stringify(graph).length > 65536)
      ctx.addIssue({ code: "custom", message: "The graph exceeds 64 KiB" });
    const ids = new Set<string>();
    for (const n of graph.nodes) {
      if (ids.has(n.id))
        ctx.addIssue({ code: "custom", message: `Duplicate step "${n.id}"` });
      ids.add(n.id);
    }
    const keys = new Map(
      graph.nodes.flatMap((n) =>
        n.type === "branch"
          ? [[n.id, new Set(n.branches.map((b) => b.key))] as const]
          : [],
      ),
    );
    for (const e of graph.edges) {
      for (const end of [e.from, e.to])
        if (!ids.has(end))
          ctx.addIssue({ code: "custom", message: `Missing step "${end}"` });
      if (e.branch !== undefined && !keys.get(e.from)?.has(e.branch))
        ctx.addIssue({
          code: "custom",
          message: `Step "${e.from}" has no path "${e.branch}"`,
        });
    }
  });
export type WorkflowGraph = z.output<typeof graphInput>;

// Responses are closed objects: every node kind shares one shape with optional parts.
const scalarOut = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const leafShape = {
  field: z
    .string()
    .optional()
    .openapi({ description: fieldDescription, example: "message.body" }),
  op: z
    .string()
    .optional()
    .openapi({ description: opDescription, example: "contains_any" }),
  value: scalarOut
    .optional()
    .openapi({ description: valueDescription, example: "urgent" }),
  values: z
    .array(z.string())
    .optional()
    .openapi({ description: valuesDescription, example: ["refund"] }),
};
const leafOut = z.object(leafShape);
const innerOut = z.object({
  ...leafShape,
  all: z.array(leafOut).optional().openapi({ description: allDescription }),
  any: z.array(leafOut).optional().openapi({ description: anyDescription }),
});
const conditionOut = z.object({
  ...leafShape,
  all: z.array(innerOut).optional().openapi({ description: allDescription }),
  any: z.array(innerOut).optional().openapi({ description: anyDescription }),
});
export const actionOut = z.object({
  type: z.string().openapi({
    description:
      "The action: `assign_agent`, `assign_team`, `add_tag`, `set_priority`, `snooze`, `close` or `reopen`.",
    example: "assign_team",
  }),
  principalId: z
    .string()
    .optional()
    .openapi({
      description: `\`assign_agent\` only. ${principalIdDescription}`,
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
  teamId: z
    .string()
    .optional()
    .openapi({
      description: `\`assign_team\` only. ${teamIdDescription}`,
      example: "team_01m8rxfrbhfzr9r83a29m5ke14",
    }),
  tagId: z
    .string()
    .optional()
    .openapi({
      description: `\`add_tag\` only. ${tagIdDescription}`,
      example: "conversation_tag_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
  priority: z
    .string()
    .optional()
    .openapi({
      description: `\`set_priority\` only. ${priorityDescription}`,
      example: "high",
    }),
  seconds: z
    .number()
    .optional()
    .openapi({
      description: `\`snooze\` only. ${secondsDescription}`,
      example: 3600,
    }),
});
export const graphOut = z.object({
  nodes: z
    .array(
      z.object({
        id: z.string().openapi({
          description: stepIdDescription,
          example: "assign-billing",
        }),
        type: z.string().openapi({
          description:
            "The step kind. `trigger`: the entry step. `action`: applies `action`. `condition`: stops the run unless `condition` holds. `branch`: follows the first path in `branches` whose condition holds.",
          example: "action",
        }),
        action: actionOut
          .optional()
          .openapi({ description: "Action steps only: the action to apply." }),
        condition: conditionOut.optional().openapi({
          description: `Condition steps only. ${conditionDescription}`,
        }),
        branches: z
          .array(
            z.object({
              key: z.string().openapi({
                description: branchKeyDescription,
                example: "billing",
              }),
              condition: conditionOut.openapi({
                description: conditionDescription,
              }),
            }),
          )
          .optional()
          .openapi({
            description: `Branch steps only. ${branchesDescription}`,
          }),
      }),
    )
    .openapi({ description: nodesDescription }),
  edges: z
    .array(
      z.object({
        from: z
          .string()
          .openapi({ description: edgeFromDescription, example: "trigger" }),
        to: z.string().openapi({
          description: edgeToDescription,
          example: "assign-billing",
        }),
        branch: z
          .string()
          .optional()
          .openapi({ description: edgeBranchDescription, example: "billing" }),
      }),
    )
    .openapi({ description: edgesDescription }),
});
export const workflowOut = z.object({
  id: z.string().openapi({
    description: "The workflow ID.",
    example: "workflow_01m8rxfrbhfzr9r837k90wcggm",
  }),
  name: z.string().openapi({
    description: "The workflow's display name.",
    example: "Route billing questions",
  }),
  class: z.string().openapi({
    description:
      "How the workflow runs. Workflows created through the API are `background`: they change the conversation without messaging the customer. An imported workflow can be `customer_facing`.",
    example: "background",
  }),
  status: z.enum(["draft", "live", "paused"]).openapi({
    description:
      "`draft`: saved but never runs. `live`: runs on its trigger. `paused`: kept but does not run.",
    example: "live",
  }),
  sortOrder: z.number().openapi({
    description:
      "The position in run order, lowest first. Runs that one event starts are queued in this order.",
    example: 0,
  }),
  triggerType: z.string().openapi({
    description:
      "The event that starts the workflow, for example `conversation.priority_changed`. An imported workflow can hold a trigger that is not available; it cannot be published.",
    example: "message.created",
  }),
  graph: graphOut.openapi({
    description:
      "The workflow's steps and edges. A stored graph that does not fit this shape, such as an imported one, reads as empty.",
  }),
  /** The teammate a live workflow acts as: the author of its newest version. */
  actorPrincipalId: z.string().nullable().openapi({
    description:
      "The teammate principal the workflow acts as when it runs: the author of its newest version. Null when no author is on record, for example after that principal was deleted; a live workflow without one fails each run as denied.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the workflow was created.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description:
      "When the workflow's name, trigger, graph or status last changed.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});

/** A stored graph as the response shape. An imported graph that does not fit reads as empty. */
export function viewGraph(raw: unknown): z.output<typeof graphOut> {
  const parsed = graphOut.safeParse(raw);
  return parsed.success ? parsed.data : { nodes: [], edges: [] };
}

export const view = (row: Workflow, actorPrincipalId: string | null) => ({
  id: row.id,
  name: row.name,
  class: row.class,
  status: row.status,
  sortOrder: row.sortOrder,
  triggerType: row.triggerType,
  graph: viewGraph(row.graph),
  actorPrincipalId,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export async function findWorkflow(
  db: Database,
  workflowId: Workflow["id"],
  lock = false,
) {
  const query = db
    .select()
    .from(workflows)
    .where(and(eq(workflows.id, workflowId), isNull(workflows.deletedAt)));
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw notFound("Workflow");
  return row;
}

/**
 * The teammate each workflow acts as: the author of its newest version. Publishing, and every
 * change to what it does, writes a version under the workflow row lock, so the newest author
 * is the teammate who last put its current logic into effect. Null: nobody (deleted).
 */
export async function actorsOf(db: Database, ids: Workflow["id"][]) {
  if (!ids.length) return new Map<string, Workflow["createdBy"]>();
  const rows = await db
    .selectDistinctOn([workflowVersions.workflowId], {
      workflowId: workflowVersions.workflowId,
      createdBy: workflowVersions.createdBy,
    })
    .from(workflowVersions)
    .where(inArray(workflowVersions.workflowId, ids))
    .orderBy(
      workflowVersions.workflowId,
      desc(workflowVersions.createdAt),
      desc(workflowVersions.id),
    );
  return new Map<string, Workflow["createdBy"]>(
    rows.map((row) => [row.workflowId, row.createdBy]),
  );
}

export const actingPrincipal = async (db: Database, id: Workflow["id"]) =>
  (await actorsOf(db, [id])).get(id) ?? null;

const KEPT_VERSIONS = 50;

/** Snapshots the workflow as `createdBy` saved it and keeps the newest 50 versions. Call it under the row lock. */
export async function writeVersion(
  db: Database,
  row: Workflow,
  createdBy: NonNullable<Workflow["createdBy"]>,
) {
  await db.insert(workflowVersions).values({
    workflowId: row.id,
    name: row.name,
    triggerType: row.triggerType,
    triggerSettings: row.triggerSettings,
    graph: row.graph,
    createdBy,
    // After the row lock, so version order is save order, not transaction-start order.
    createdAt: sql`clock_timestamp()`,
  });
  const kept = db
    .select({ id: workflowVersions.id })
    .from(workflowVersions)
    .where(eq(workflowVersions.workflowId, row.id))
    .orderBy(desc(workflowVersions.createdAt), desc(workflowVersions.id))
    .limit(KEPT_VERSIONS);
  await db
    .delete(workflowVersions)
    .where(
      and(
        eq(workflowVersions.workflowId, row.id),
        notInArray(workflowVersions.id, kept),
      ),
    );
}

/** Every teammate, team and tag that an action names must exist in this workspace now. */
export async function checkReferences(
  db: Database,
  members: readonly string[],
  graph: WorkflowGraph,
) {
  for (const n of graph.nodes) {
    if (n.type !== "action") continue;
    const action = n.action;
    if (action.type === "assign_agent") {
      const [teammate] = await currentTeammates(db, members, [
        action.principalId,
      ]);
      if (!teammate) throw notFound("Teammate");
    }
    if (action.type === "assign_team") await resolveTeam(db, action.teamId);
    if (action.type === "add_tag") await resolveLiveTag(db, action.tagId);
  }
}

/** The snapshot conditions read: the conversation now, and the message the event names. */
export async function loadContext(
  db: Database,
  conversation: Conversation,
  messageId?: TypeId<"conversation_msg">,
): Promise<ConditionContext> {
  const [product] = conversation.productId
    ? await db
        .select({ slug: supportProducts.slug })
        .from(supportProducts)
        .where(eq(supportProducts.id, conversation.productId))
        .limit(1)
    : [];
  const tags = await db
    .select({ id: conversationTagAssignments.conversationTagId })
    .from(conversationTagAssignments)
    .where(eq(conversationTagAssignments.conversationId, conversation.id));
  const [message] = messageId
    ? await db
        .select({
          body: conversationMessages.content,
          sender: conversationMessages.senderType,
        })
        .from(conversationMessages)
        .where(
          and(
            eq(conversationMessages.id, messageId),
            eq(conversationMessages.conversationId, conversation.id),
            isNull(conversationMessages.deletedAt),
          ),
        )
    : [];
  return {
    conversation: {
      status: conversation.status,
      channel: conversation.channel,
      priority: conversation.priority,
      tagIds: tags.map((tag) => tag.id),
      teamId: conversation.assignedTeamId,
      product: product?.slug ?? null,
      attributes: conversation.customAttributes ?? {},
    },
    message: message ?? null,
  };
}
