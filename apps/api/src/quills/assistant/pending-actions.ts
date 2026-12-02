import { and, desc, eq, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  ASSISTANT_PENDING_ACTION_STATUSES,
  assistantPendingActions,
} from "../../database/quills/schema/assistant-pending-actions";
import { assistantToolCalls } from "../../database/quills/schema/assistant-tool-calls";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { webhookEvent } from "../framework/webhook-config";
import { findConversation } from "../support/conversation-model";
import { connectorCall, isConnectorTool, liveTool } from "./connector-tools";
import { verifyApprovalToken } from "./ai/tool";
import { isWriteTool, writeTools } from "./tools";

// Actions the assistant proposed. Approval runs the tool in the approver's request: the route
// checks the approver's quills:update (and API-key scope), which is every write tool's action,
// then calls the same support domain function as the teammate's own route and records the
// same change event. A rejected, expired or decided action never runs. A connector action
// reaches no network here: approval sets it `approved`, and the worker runs it once.

const params = z.object({
  actionId: flexibleToTypeIdSchema("assistant_action").openapi({
    description: "The proposed action's ID (TypeID or UUID)",
    example: "assistant_action_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const previewValueSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .nullable();
const previewDiffSchema = z
  .object({
    targetType: z.enum(["conversation", "ticket", "connector"]).openapi({
      description: "The kind of record that the action changes",
      example: "conversation",
    }),
    targetId: z.string().nullable().openapi({
      description: "The changed record's ID. Null when the tool names none.",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
    fields: z
      .array(
        z.object({
          field: z.string().openapi({
            description: "The field that changes",
            example: "status",
          }),
          before: previewValueSchema.openapi({
            description: "The field's value now. Null: empty or unknown.",
            example: "open",
          }),
          after: previewValueSchema.openapi({
            description: "The value that the action would set. Null: cleared.",
            example: "closed",
          }),
        }),
      )
      .openapi({ description: "Field-by-field changes the action would make" }),
    recordCount: z.number().int().openapi({
      description: "How many records the action changes",
      example: 1,
    }),
  })
  .nullable()
  .openapi({
    description:
      "Preview of what the action would change, for the approver. Null when the tool provides no preview.",
  });
const actionSchema = z.object({
  id: z.string().openapi({
    description: "The proposed action's ID",
    example: "assistant_action_01m8rxfrbhfzr9r837k90wcggm",
  }),
  toolName: z.string().openapi({
    description: "The write tool or connector tool that the action runs",
    example: "set_conversation_status",
  }),
  summary: z.string().openapi({
    description:
      "One-line description of the action, written when it was proposed",
    example: "Close the conversation",
  }),
  previewDiff: previewDiffSchema,
  procedureId: z.string().nullable().openapi({
    description:
      "The skill whose tool allowlist was in force when the action was proposed. Null: none.",
    example: "skill_01m8rxfrbhfzr9r837k90wcggm",
  }),
  originRole: z.string().openapi({
    description:
      "The assistant role that proposed the action, for example customer_support, copilot_qa or workspace_assistant",
    example: "copilot_qa",
  }),
  status: z.enum(ASSISTANT_PENDING_ACTION_STATUSES).openapi({
    description:
      "proposed: awaiting a decision. approved: approved connector action that a worker runs next. rejected: a teammate rejected it. expired: no decision before expiresAt. executed: the change was made. failed: the worker's connector call failed.",
    example: "proposed",
  }),
  conversationId: z.string().nullable().openapi({
    description:
      "The conversation that the action belongs to. Exactly one of conversationId and ticketId is set.",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  ticketId: z.string().nullable().openapi({
    description:
      "The ticket that the action belongs to. Exactly one of conversationId and ticketId is set.",
    example: null,
  }),
  requestedById: z.string().nullable().openapi({
    description:
      "The principal that filed the proposal: an API key's service principal, the assistant, or the teammate asking in the app. Null when not recorded.",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
  decidedById: z.string().nullable().openapi({
    description:
      "The principal that approved or rejected the action. Null until decided.",
    example: null,
  }),
  error: z.string().nullable().openapi({
    description: "Why a run failed. Null unless the action failed.",
    example: null,
  }),
  proposedAt: responseTimestamp.openapi({
    description: "When the assistant proposed the action",
    example: "2026-11-30T14:05:00.000Z",
  }),
  expiresAt: responseTimestamp.openapi({
    description: "When the proposal expires if nobody decides it",
    example: "2026-11-30T14:20:00.000Z",
  }),
  decidedAt: nullableResponseTimestamp.openapi({
    description:
      "When the action was approved or rejected. Null until decided.",
    example: null,
  }),
  executedAt: nullableResponseTimestamp.openapi({
    description: "When the change was made. Null until executed.",
    example: null,
  }),
});
const columns = {
  id: assistantPendingActions.id,
  toolName: assistantPendingActions.toolName,
  summary: assistantPendingActions.summary,
  previewDiff: assistantPendingActions.previewDiff,
  procedureId: assistantPendingActions.procedureId,
  originRole: assistantPendingActions.originRole,
  status: assistantPendingActions.status,
  conversationId: assistantPendingActions.conversationId,
  ticketId: assistantPendingActions.ticketId,
  requestedById: assistantPendingActions.requestedById,
  decidedById: assistantPendingActions.decidedById,
  error: assistantPendingActions.error,
  proposedAt: assistantPendingActions.proposedAt,
  expiresAt: assistantPendingActions.expiresAt,
  decidedAt: assistantPendingActions.decidedAt,
  executedAt: assistantPendingActions.executedAt,
};
type ActionId = z.output<typeof params>["actionId"];
const notFound = () => new HTTPException(404, { message: "Action not found" });
const errors = {
  404: "No proposed action with this ID in the workspace, or its conversation no longer exists",
  409: "The action was already decided or expired, the approval token is missing, invalid or used, or the tool can no longer run (unknown tool, invalid arguments, or a connector that no longer offers it)",
};

/** A live proposal, locked for the decision. 409 once decided or expired. */
async function proposal(db: Database, id: ActionId, approvalToken?: string) {
  const [row] = await db
    .select({
      ...columns,
      args: assistantPendingActions.args,
      approvalTokenHash: assistantPendingActions.approvalTokenHash,
    })
    .from(assistantPendingActions)
    .where(eq(assistantPendingActions.id, id))
    .for("update");
  if (!row) throw notFound();
  if (row.status !== "proposed")
    throw new HTTPException(409, {
      message: "This action was already decided",
    });
  if (row.expiresAt <= new Date()) {
    throw new HTTPException(409, { message: "This action expired" });
  }
  if (row.approvalTokenHash) {
    if (
      !approvalToken ||
      !(await verifyApprovalToken(approvalToken, row.approvalTokenHash))
    ) {
      throw new HTTPException(409, {
        message: "Invalid or already used approval token",
      });
    }
  } else if (approvalToken !== undefined) {
    throw new HTTPException(409, {
      message: "Invalid or already used approval token",
    });
  }
  return row;
}

const listActions = defineQuillsRoute({
  method: "get",
  path: "/assistant/pending-actions",
  operationId: "listQuillsAssistantPendingActions",
  summary: "List the actions the assistant proposed",
  description:
    "Lists actions that the assistant proposed, newest first. Filters combine with AND. Requires the `read` permission.",
  action: "read",
  query: z.object({
    status: z.enum(ASSISTANT_PENDING_ACTION_STATUSES).optional().openapi({
      description: "Only actions in this status. Omit for every status.",
      example: "proposed",
    }),
    conversationId: flexibleToTypeIdSchema("conversation").optional().openapi({
      description: "Only actions on this conversation (TypeID or UUID)",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
    ticketId: flexibleToTypeIdSchema("ticket").optional().openapi({
      description: "Only actions on this ticket (TypeID or UUID)",
      example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description: "Maximum number of actions to return. Default: 50.",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(actionSchema).openapi({
      description: "The matching actions, most recently proposed first",
    }),
  }),
  responseDescription: "The actions",
  handler: async ({ db, query }) => {
    const where: (SQL | undefined)[] = [
      query.status && eq(assistantPendingActions.status, query.status),
      query.conversationId &&
        eq(assistantPendingActions.conversationId, query.conversationId),
      query.ticketId && eq(assistantPendingActions.ticketId, query.ticketId),
    ];
    return {
      items: await db
        .select(columns)
        .from(assistantPendingActions)
        .where(and(...where))
        .orderBy(desc(assistantPendingActions.proposedAt))
        .limit(query.limit),
    };
  },
});

const getAction = defineQuillsRoute({
  method: "get",
  path: "/assistant/pending-actions/{actionId}",
  operationId: "getQuillsAssistantPendingAction",
  summary: "Get one proposed action",
  description:
    "Returns one action that the assistant proposed, with its preview and status. Requires the `read` permission.",
  action: "read",
  params,
  response: actionSchema,
  responseDescription: "The action",
  errors: { 404: "No proposed action with this ID in the workspace" },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(columns)
      .from(assistantPendingActions)
      .where(eq(assistantPendingActions.id, params.actionId));
    if (!row) throw notFound();
    return row;
  },
});

const changeSchema = z
  .object({
    type: webhookEvent.openapi({
      description: "The change event recorded for the approved action",
      example: "conversation.status_changed",
    }),
    entityType: z.enum(["conversation", "conversation_message"]).openapi({
      description: "The kind of record that changed",
      example: "conversation",
    }),
    entityId: z.string().openapi({
      description: "The changed record's ID",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
    payload: z
      .array(
        z.object({
          key: z.string().openapi({
            description: "Payload key",
            example: "status",
          }),
          value: z.string().openapi({
            description: "Payload value, as a string",
            example: "closed",
          }),
        }),
      )
      .openapi({
        description: "The change event's payload, as key/value pairs",
      }),
  })
  .openapi({
    description:
      "The change that a built-in tool made. Null for a connector action, a rejection, or a tool that found nothing to change.",
  });

async function executeApproval(
  db: Database,
  actor: { principalId: any; userId: string; workspaceId: string },
  actionId: ActionId,
  approvalToken?: string,
) {
  const row = await proposal(db, actionId, approvalToken);
  const name = row.toolName;
  if (isConnectorTool(name)) {
    const call = connectorCall.safeParse(row.args);
    if (!call.success || !(await liveTool(db, call.data, name)))
      throw new HTTPException(409, { message: "This action cannot run" });
    const [updated] = await db
      .update(assistantPendingActions)
      .set({
        status: "approved",
        approvalTokenHash: null,
        decidedById: actor.principalId,
        decidedAt: new Date(),
      })
      .where(eq(assistantPendingActions.id, row.id))
      .returning(columns);
    return { action: updated!, change: null };
  }
  if (!isWriteTool(name) || !row.conversationId)
    throw new HTTPException(409, { message: "This action cannot run" });
  const tool = writeTools[name];
  const args = tool.args.safeParse(row.args);
  if (!args.success)
    throw new HTTPException(409, { message: "This action cannot run" });
  const started = Date.now();
  const conversation = await findConversation(db, row.conversationId, true);
  const change = await tool.execute(
    db,
    actor,
    conversation,
    args.data as never,
  );
  const now = new Date();
  const [updated] = await db
    .update(assistantPendingActions)
    .set({
      status: "executed",
      approvalTokenHash: null,
      decidedById: actor.principalId,
      decidedAt: now,
      executedAt: now,
      result: { changed: Boolean(change) },
    })
    .where(eq(assistantPendingActions.id, row.id))
    .returning(columns);
  await db.insert(assistantToolCalls).values({
    conversationId: row.conversationId,
    pendingActionId: row.id,
    toolName: name,
    args: row.args,
    status: "succeeded",
    resultSummary: change ? "Changed" : "No change needed",
    latencyMs: Date.now() - started,
    principalId: actor.principalId,
  });
  return {
    action: updated!,
    change: change && {
      ...change,
      payload: Object.entries(change.payload).map(([key, value]) => ({
        key,
        value,
      })),
    },
  };
}

const approveAction = defineQuillsRoute({
  method: "post",
  path: "/assistant/pending-actions/{actionId}/approve",
  operationId: "approveQuillsAssistantAction",
  summary: "Approve and run a proposed action",
  description:
    "Approves a proposed action. Requires the `update` permission, the permission of every write tool. A built-in tool runs now, in this request, through the same domain checks as the teammate's own route; its change event names the approver. A failed check (for example a missing required attribute) leaves the action proposed. A connector tool's action becomes `approved` here when its connector still offers the tool and the arguments fit its schema; a worker then calls the tool once and sets the action `executed` or `failed`. Records the tool's change event (with `assistantActionId` in its payload) or, when nothing changed or for a connector action, an `assistant_action.approved` event. A decided or expired action returns 409, so a repeated approval never runs twice. An action that has an approval token must be approved through the decision route.",
  action: "update",
  params,
  response: z.object({
    action: actionSchema.openapi({
      description: "The action after the approval",
    }),
    change: changeSchema.nullable(),
  }),
  responseDescription:
    "The executed action and the change it made, or an approved connector action that a worker runs next",
  errors,
  event: ({ params }, result) =>
    result.change
      ? {
          type: result.change.type,
          entityType: result.change.entityType,
          entityId: result.change.entityId,
          payload: {
            ...Object.fromEntries(
              result.change.payload.map((entry) => [entry.key, entry.value]),
            ),
            assistantActionId: params.actionId,
          },
        }
      : {
          type: "assistant_action.approved",
          entityType: "assistant_action",
          entityId: params.actionId,
        },
  handler: async ({ db, actor, params }) =>
    executeApproval(db, actor, params.actionId),
});

const rejectAction = defineQuillsRoute({
  method: "post",
  path: "/assistant/pending-actions/{actionId}/reject",
  operationId: "rejectQuillsAssistantAction",
  summary: "Reject a proposed action",
  description:
    "Rejects a proposed action; it never runs. Requires the `update` permission, as an approval does. Records an `assistant_action.rejected` event. An action that has an approval token must be decided through the decision route.",
  action: "update",
  params,
  response: actionSchema,
  responseDescription: "The rejected action",
  errors: {
    404: "No proposed action with this ID in the workspace",
    409: "The action was already decided or expired, or it needs an approval token",
  },
  event: ({ params }) => ({
    type: "assistant_action.rejected",
    entityType: "assistant_action",
    entityId: params.actionId,
  }),
  handler: async ({ db, actor, params }) => {
    const row = await proposal(db, params.actionId);
    const [updated] = await db
      .update(assistantPendingActions)
      .set({
        status: "rejected",
        approvalTokenHash: null,
        decidedById: actor.principalId,
        decidedAt: new Date(),
      })
      .where(eq(assistantPendingActions.id, row.id))
      .returning(columns);
    return updated!;
  },
});

const decideAction = defineQuillsRoute({
  method: "post",
  path: "/assistant/pending-actions/{actionId}/decision",
  operationId: "decideQuillsAssistantAction",
  summary: "Approve or reject a proposed action with optional single-use token",
  description:
    "Approves or rejects a proposed action in one call. An action created with an approval token requires that token, and the token works once; an action without one rejects any token. A proposal expires 15 minutes after it is made. Approval behaves like the approve route: a built-in tool runs in this request and a connector action becomes `approved` for a worker. Records the tool's change event, `assistant_action.approved` or `assistant_action.rejected`. Requires the `update` permission.",
  action: "update",
  params,
  body: z.object({
    decision: z.enum(["approve", "reject"]).openapi({
      description: "approve: run the action. reject: discard it.",
      example: "approve",
    }),
    approvalToken: z.string().min(1).max(256).optional().openapi({
      description:
        "Single-use approval token issued with the proposal. Required when the action has one; must be omitted when it has none.",
      example: "9f2c4e1ab07d5f3e8c6b2a194d0e7f5a3c8b1d6e2f9a4c07",
    }),
    reason: z.string().trim().max(500).optional().openapi({
      description:
        "Why the action was rejected, stored with a rejection. Ignored on approval.",
      example: "The customer already confirmed the fix.",
    }),
  }),
  response: z.object({
    action: actionSchema.openapi({
      description: "The action after the decision",
    }),
    change: changeSchema.nullable(),
  }),
  responseDescription: "The decided action and any resulting domain change",
  errors,
  event: ({ params, body }, result) =>
    body.decision === "reject"
      ? {
          type: "assistant_action.rejected",
          entityType: "assistant_action",
          entityId: params.actionId,
        }
      : result.change
        ? {
            type: result.change.type,
            entityType: result.change.entityType,
            entityId: result.change.entityId,
            payload: {
              ...Object.fromEntries(
                result.change.payload.map((entry) => [entry.key, entry.value]),
              ),
              assistantActionId: params.actionId,
            },
          }
        : {
            type: "assistant_action.approved",
            entityType: "assistant_action",
            entityId: params.actionId,
          },
  handler: async ({ db, actor, params, body }) => {
    if (body.decision === "approve") {
      return executeApproval(db, actor, params.actionId, body.approvalToken);
    }
    const row = await proposal(db, params.actionId, body.approvalToken);
    const [updated] = await db
      .update(assistantPendingActions)
      .set({
        status: "rejected",
        approvalTokenHash: null,
        decisionReason: body.reason ?? null,
        decidedById: actor.principalId,
        decidedAt: new Date(),
      })
      .where(eq(assistantPendingActions.id, row.id))
      .returning(columns);
    return { action: updated!, change: null };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listActions)
  .openapi(...getAction)
  .openapi(...approveAction)
  .openapi(...rejectAction)
  .openapi(...decideAction);
