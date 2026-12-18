import { and, desc, eq, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { assistantPendingActions } from "../../database/quills/schema/assistant-pending-actions";
import { assistantToolCalls } from "../../database/quills/schema/assistant-tool-calls";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { findConversation } from "../support/conversation-model";
import { connectorCall, isConnectorTool, liveTool } from "./connector-tools";
import { verifyApprovalToken } from "./ai/tool";
import { isWriteTool, writeTools } from "./tools";
import {
  actionSchema,
  changeSchema,
  decisionBody,
  listQuery,
  params,
} from "./pending-actions-schema";
import {
  redactApprovalArgs,
  redactPreviewDiff,
} from "./pending-actions-redact";

// Actions the assistant proposed. Approval runs the tool in the approver's request: the route
// checks the approver's quills:update (and API-key scope), which is every write tool's action,
// then calls the same support domain function as the teammate's own route and records the
// same change event. A rejected, expired or decided action never runs. A connector action
// reaches no network here: approval sets it `approved`, and the worker runs it once.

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
  query: listQuery,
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
    const rows = await db
      .select({ ...columns, args: assistantPendingActions.args })
      .from(assistantPendingActions)
      .where(and(...where))
      .orderBy(desc(assistantPendingActions.proposedAt))
      .limit(query.limit);
    return {
      items: rows.map((row) => ({
        ...row,
        previewDiff: redactPreviewDiff(row.previewDiff),
        args: redactApprovalArgs(row.args),
      })),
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
      .select({ ...columns, args: assistantPendingActions.args })
      .from(assistantPendingActions)
      .where(eq(assistantPendingActions.id, params.actionId));
    if (!row) throw notFound();
    return {
      ...row,
      previewDiff: redactPreviewDiff(row.previewDiff),
      args: redactApprovalArgs(row.args),
    };
  },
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
  body: decisionBody,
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
