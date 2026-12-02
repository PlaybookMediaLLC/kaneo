import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import { spamBlocks } from "../../database/quills/schema/spam-blocks";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import {
  assigneeInput,
  conflict,
  notFound,
  priorities,
  type Conversation,
} from "./conversation-model";
import {
  assignAgent,
  assignTeam,
  attachTag,
  endConversation,
  requireClosable,
  resolveAssignee,
  resolveLiveTag,
  resolveTeam,
  restoreFromSpam,
  setPriority,
  setStatus,
  snooze,
} from "./conversation-ops";
import {
  assertConversationVisible,
  conversationVisibilitySql,
} from "./visibility";

// All or nothing: the request is one transaction, so a missing ID, a blocked close or an
// invalid target throws and rolls back every conversation of the batch.

const ids = z
  .array(flexibleToTypeIdSchema("conversation"))
  .min(1)
  .max(100)
  .refine(
    (list) => new Set(list).size === list.length,
    "Each ID can appear only once",
  )
  .openapi({
    description:
      "IDs of the conversations to act on, as TypeIDs or UUIDs. 1 to 100, each at most once.",
    example: [
      "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
      "conversation_01m8rxv9wze05sk3mqg8q40byn",
    ],
  });

/** Every conversation of the batch, locked in ID order so parallel batches cannot deadlock. 404 if one is missing. */
async function lockAll(
  db: Database,
  list: TypeId<"conversation">[],
  actorPrincipalId: TypeId<"principal">,
  mode: "reply" | "owner" = "reply",
) {
  const rows = await db
    .select()
    .from(conversations)
    .where(
      and(
        inArray(conversations.id, list),
        conversationVisibilitySql(actorPrincipalId),
      ),
    )
    .orderBy(asc(conversations.id))
    .for("update");
  if (rows.length !== list.length) throw notFound("Conversation");
  for (const row of rows) {
    if (row.visibility !== "private") continue;
    if (mode === "owner" && row.ownerPrincipalId !== actorPrincipalId) {
      throw new HTTPException(403, {
        message: "Only the conversation owner can delete a private thread.",
      });
    }
    await assertConversationVisible(
      db,
      row,
      { principalId: actorPrincipalId },
      { requireReply: true },
    );
  }
  return rows;
}

const action = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("assign").openapi({
        description:
          "`assign`: assign every conversation to one teammate, or unassign them.",
      }),
      assigneePrincipalId: assigneeInput,
    }),
    z.object({
      type: z.literal("assign_team").openapi({
        description:
          "`assign_team`: assign every conversation to one team, or clear the team.",
      }),
      teamId: flexibleToTypeIdSchema("team").nullable().openapi({
        description:
          "Team to assign, as a TypeID or its UUID. The team must exist and not be deleted. Null clears the team.",
        example: "team_01m8rxv9wze05sk3nqtd18s18g",
      }),
    }),
    z.object({
      type: z.literal("priority").openapi({
        description: "`priority`: set the same priority on every conversation.",
      }),
      priority: z.enum(priorities).openapi({
        description:
          "New priority. `none` clears it; `low`, `medium`, `high` and `urgent` go from lowest to highest.",
        example: "urgent",
      }),
    }),
    z.object({
      type: z.literal("snooze").openapi({
        description: "`snooze`: snooze every conversation.",
      }),
      until: z.iso.datetime({ offset: true }).max(64).nullable().openapi({
        description:
          "Wake time, ISO 8601 with a UTC offset. Null snoozes until the customer replies.",
        example: "2026-03-16T08:00:00Z",
      }),
    }),
    z.object({
      type: z.literal("tag").openapi({
        description: "`tag`: add one tag to every conversation.",
      }),
      tagId: flexibleToTypeIdSchema("conversation_tag").openapi({
        description:
          "Tag to add, as a TypeID or its UUID. It must be a live (not archived) tag. Conversations that already carry it count as unchanged.",
        example: "conversation_tag_01m8rxv9wze05sk3nrfb1dvz76",
      }),
    }),
    z.object({
      type: z.literal("close").openapi({
        description:
          "`close`: close every conversation without an end reason. Each open or snoozed one needs every attribute marked required to close filled.",
      }),
    }),
    z.object({
      type: z.literal("reopen").openapi({
        description:
          "`reopen`: set every conversation to `open`, waking snoozed ones and clearing the end reason, end note and spam marker of closed ones. Each closed one gets a `Conversation reopened` notice that the customer also sees.",
      }),
    }),
    z.object({
      type: z.literal("restore_spam").openapi({
        description:
          "`restore_spam`: reopen conversations ended as spam. Every conversation must have been ended as spam.",
      }),
    }),
    z.object({
      type: z.literal("mark_spam").openapi({
        description:
          "`mark_spam`: end every conversation as spam (`spamReason` `manual`), without the required-attribute check.",
      }),
      blockVisitors: z.boolean().optional().openapi({
        description:
          "When true, also blocks each conversation's visitor for 30 days, unless the visitor is a teammate. An existing block on the visitor is renewed for 30 days. Defaults to false.",
        example: true,
      }),
    }),
  ])
  .openapi({
    description: "The action to apply to every conversation, chosen by `type`.",
  });

const result = z.object({
  action: z.string().openapi({
    description: "The action that was applied: `action.type` from the request.",
    example: "close",
  }),
  firstId: z.string().openapi({
    description:
      "First conversation ID of the request, as sent. The recorded event names it.",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
  count: z.number().openapi({
    description: "Number of conversations in the request.",
    example: 2,
  }),
  changedIds: z.array(z.string()).openapi({
    description:
      "IDs of the conversations the action changed, in ascending ID order. Conversations already in the target state are left out.",
    example: ["conversation_01m8rxv9wze05sk3mc2x5ss7d8"],
  }),
});

const bulkUpdate = defineQuillsRoute({
  method: "post",
  path: "/conversations/bulk",
  operationId: "bulkQuillsUpdateConversations",
  summary: "Apply one action to many conversations",
  description:
    "Applies one action to up to 100 conversations in one transaction. All or nothing: a missing conversation, a missing assignee, team or tag, a close blocked by an empty attribute marked required to close, or `restore_spam` on a conversation that wasn't ended as spam fails the request with 404 or 409 and changes nothing. Each conversation gets the same changes, transcript notices and snooze wake-ups as the matching single-conversation operation. Conversations already in the target state stay unchanged and are left out of `changedIds`. Requires the `update` permission. Records one `conversation.bulk_updated` event with the action and the number of changed conversations when at least one changed.",
  action: "update",
  body: z.object({ conversationIds: ids, action }),
  response: result,
  responseDescription: "The applied action and the conversations it changed",
  errors: {
    404: "A conversation, the assignee (`assign`), the team (`assign_team`) or the live tag (`tag`) doesn't exist in this workspace",
    409: "A `close` is blocked by an empty attribute marked required to close, or `restore_spam` includes a conversation that wasn't ended as spam",
  },
  event: (_input, result) =>
    result.changedIds.length > 0 && {
      type: "conversation.bulk_updated",
      entityType: "conversation",
      entityId: result.firstId,
      payload: {
        action: result.action,
        count: String(result.changedIds.length),
      },
    },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, actor, body, loaded: members }) => {
    const step = body.action;
    // Targets are checked once, before any write.
    let apply: (conversation: Conversation) => Promise<boolean>;
    switch (step.type) {
      case "assign": {
        const assignee = await resolveAssignee(
          db,
          actor,
          members,
          step.assigneePrincipalId,
        );
        apply = (c) => assignAgent(db, actor, c, assignee);
        break;
      }
      case "assign_team": {
        const team = await resolveTeam(db, step.teamId);
        apply = (c) => assignTeam(db, actor, c, team);
        break;
      }
      case "priority":
        apply = (c) => setPriority(db, actor, c, step.priority);
        break;
      case "snooze": {
        const until = step.until ? new Date(step.until) : null;
        apply = (c) => snooze(db, actor, c, until);
        break;
      }
      case "tag": {
        const tagId = await resolveLiveTag(db, step.tagId);
        apply = (c) => attachTag(db, c, tagId);
        break;
      }
      case "close":
        apply = async (c) => {
          if (c.status !== "closed") await requireClosable(db, c);
          return setStatus(db, c, "closed", actor);
        };
        break;
      case "reopen":
        apply = (c) => setStatus(db, c, "open", actor);
        break;
      case "restore_spam":
        apply = (c) => restoreFromSpam(db, c);
        break;
      case "mark_spam":
        apply = async (c) => {
          let changed = await endConversation(db, c, "spam", null);
          if (step.blockVisitors && c.visitorPrincipalId) {
            const [visitor] = await db
              .select({ id: principal.id })
              .from(principal)
              .where(
                and(
                  eq(principal.id, c.visitorPrincipalId),
                  isNull(principal.kaneoUserId),
                ),
              )
              .limit(1);
            if (visitor) {
              await db
                .insert(spamBlocks)
                .values({
                  kind: "visitor_principal",
                  value: visitor.id,
                  reason: "Marked as spam in bulk action",
                  createdByPrincipalId: actor.principalId,
                  expiresAt: sql`now() + interval '30 days'`,
                })
                .onConflictDoUpdate({
                  target: [
                    spamBlocks.workspaceId,
                    spamBlocks.kind,
                    spamBlocks.value,
                  ],
                  set: {
                    expiresAt: sql`now() + interval '30 days'`,
                    createdByPrincipalId: actor.principalId,
                  },
                });
              changed = true;
            }
          }
          return changed;
        };
        break;
    }
    const changedIds: string[] = [];
    for (const conversation of await lockAll(
      db,
      body.conversationIds,
      actor.principalId,
    ))
      if (await apply(conversation)) changedIds.push(conversation.id);
    return {
      action: step.type,
      firstId: body.conversationIds[0]!,
      count: body.conversationIds.length,
      changedIds,
    };
  },
});

const bulkDelete = defineQuillsRoute({
  method: "post",
  path: "/conversations/bulk-delete",
  operationId: "bulkQuillsDeleteConversations",
  summary: "Delete spam-ended conversations for good",
  description:
    "Permanently deletes up to 100 conversations that were ended as spam (closed with the end reason `spam`), in one transaction. If any of them wasn't, nothing is deleted (409). Their messages, tags, participants and summaries are deleted with them, and their stored attachments are queued for cleanup. This can't be undone. Requires the `delete` permission. Records one `conversation.deleted` event with the number of deleted conversations.",
  action: "delete",
  body: z.object({ conversationIds: ids }),
  response: z.object({
    firstId: z.string().openapi({
      description:
        "First conversation ID of the request, as sent. The recorded event names it.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    deletedIds: z.array(z.string()).openapi({
      description: "IDs of the deleted conversations, in ascending ID order.",
      example: [
        "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
        "conversation_01m8rxv9wze05sk3mqg8q40byn",
      ],
    }),
  }),
  responseDescription: "The deleted conversations",
  errors: {
    404: "A conversation doesn't exist in this workspace",
    409: "A conversation isn't closed with the end reason `spam`",
  },
  event: (_input, result) => ({
    type: "conversation.deleted",
    entityType: "conversation",
    entityId: result.firstId,
    payload: { count: String(result.deletedIds.length) },
  }),
  handler: async ({ db, actor, body }) => {
    const rows = await lockAll(
      db,
      body.conversationIds,
      actor.principalId,
      "owner",
    );
    if (rows.some((row) => row.endReason !== "spam" || row.status !== "closed"))
      throw conflict("Only conversations ended as spam can be deleted");
    await db
      .delete(conversations)
      .where(inArray(conversations.id, body.conversationIds));
    return {
      firstId: body.conversationIds[0]!,
      deletedIds: rows.map((row) => row.id),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...bulkUpdate)
  .openapi(...bulkDelete);
