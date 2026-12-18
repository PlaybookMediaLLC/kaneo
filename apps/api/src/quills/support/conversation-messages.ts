import { pendingSender } from "./reply-actions";
import { pendingReplyActions } from "../../database/quills/schema/reply-follow-ups";
import { actionsInput } from "./conversation-action-schema";
import { applyReplyActions } from "./reply-action-changes";
import { prepareReplyActions, loadReleasePermissions } from "./reply-actions";
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { FileId, PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  conversationMessageFlags,
  conversationMessageMentions,
  conversationMessageReactions,
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { conversationDrafts } from "../../database/quills/schema/email-mailboxes";
import {
  defineQuillsRoute,
  type Database,
  type QuillsChange,
  type QuillsActor,
} from "../framework/define-route";

import {
  queueMailboxDraftDelete,
  queueMailboxStateSync,
} from "../framework/mailbox-bridge";
import { memberUserIds } from "../framework/platform-reads";
import {
  conflict,
  conversationItem,
  conversationParams,
  currentTeammates,
  findConversation,
  loadConversation,
  messageParams,
  messageText,
  notFound,
  preview,
  type ConversationId,
} from "./conversation-model";
import { insertReply } from "./conversation-ops";
import { attachmentIds, attachMessageFiles } from "./message-attachments";
import {
  assertConversationVisible,
  conversationVisibilitySql,
} from "./visibility";
import {
  findContentMessage,
  findMessage,
  loadMessage,
  messageSchema,
  type MessageId,
  reactionEmojis,
  reactionsFor,
  reactionsSchema,
  selectMessages,
  toMessages,
} from "./message-model";
import {
  enqueueScheduledSendJob,
  recallScheduledMessage,
  releaseScheduledMessage,
  resolveScheduledSendAt,
} from "./scheduled-send-ops";
import { assertConversationAccess, resolveAllowedTeamIds } from "./team-scope";

async function assertMessageConversationVisible(
  db: Database,
  conversationId: ConversationId | null | undefined,
  actor: { principalId: typeof conversations.$inferSelect.visitorPrincipalId },
  opts?: { requireReply?: boolean },
) {
  if (!conversationId) return;
  const conversation = await findConversation(db, conversationId);
  await assertConversationVisible(db, conversation, actor, opts);
}

const listMessages = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/messages",
  operationId: "listQuillsConversationMessages",
  summary: "List a conversation's messages, newest first",
  description:
    "Lists one page of a conversation's messages, newest first (by `createdAt`, then ID). Deleted and recalled messages are left out; replies still held for undo-send or a scheduled send are included with `sendStatus: scheduled`. Internal notes and team-only notices appear only with `includeInternal=true`. To page back, pass the previous page's `nextCursor` as `before`. Requires the `read` permission. A caller without the `update` permission who belongs to teams sees only conversations assigned to one of those teams; any other conversation answers 404.",
  action: "read",
  allowItemScoped: "read",
  callerActions: true,
  params: conversationParams,
  query: z.object({
    includeInternal: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true")
      .openapi({
        description:
          "Whether to include internal notes and team-only system notices. `true` or `false`. Defaults to `false`.",
        example: "true",
      }),
    messageId: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
      description:
        "Return only this message if visible in this conversation, including older saved messages. All other filters still apply.",
      example: "conversation_msg_01m8rxy505fewvz412bd547egh",
    }),
    before: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
      description:
        "Cursor: ID of a message of this conversation. Only messages older than it are returned. Pass the previous page's `nextCursor`; it still works if that message was deleted since. A message of another conversation answers 404. Accepts the TypeID or its UUID. Omit for the newest page.",
      example: "conversation_msg_01m8rxy505fewvz412bd547egh",
    }),
    limit: pagingNumber(1, 100, 30).openapi({
      description:
        "Maximum number of messages to return, 1 to 100. Defaults to 30.",
    }),
  }),
  response: z.object({
    items: z.array(messageSchema).openapi({
      description: "Messages on this page, newest first.",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "ID of the oldest message on this page, to pass as `before` for the next page. Null on the last page.",
      example: "conversation_msg_01m8rxy505fewvz412bd547egh",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether older messages exist beyond this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of messages",
  errors: {
    404: "Conversation not found or not visible to the caller's teams, or the cursor or requested message is unavailable in this conversation",
    409: "Not returned by this route",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    query,
    isLimitedCollaborator,
  }) => {
    const conversation = await findConversation(db, params.conversationId);
    // Private mailbox conversations stay hidden from everyone they aren't shared with (#301).
    await assertConversationVisible(db, conversation, actor);
    await assertConversationAccess({
      db,
      workspaceId,
      actor,
      actions,
      conversationId: params.conversationId,
      assignedTeamId: conversation.assignedTeamId,
      isLimitedCollaborator,
    });
    await validateMessageCursor(db, conversation.id, query.before);
    const keys = sql`${conversationMessages.createdAt}, ${conversationMessages.id}`;
    const rows = await selectMessages(
      db,
      and(
        eq(conversationMessages.conversationId, conversation.id),
        isNull(conversationMessages.deletedAt),
        ne(conversationMessages.sendStatus, "recalled"),
        query.messageId
          ? eq(conversationMessages.id, query.messageId)
          : undefined,
        query.includeInternal
          ? undefined
          : eq(conversationMessages.isInternal, false),
        query.before
          ? sql`(${keys}) < (select ${keys} from ${conversationMessages} where ${eq(conversationMessages.id, query.before)})`
          : undefined,
      ),
    )
      .orderBy(
        desc(conversationMessages.createdAt),
        desc(conversationMessages.id),
      )
      .limit(query.limit + 1);
    if (query.messageId && !rows.length) throw notFound("Message");
    const hasMore = rows.length > query.limit;
    const items = await toMessages(db, actor, rows.slice(0, query.limit));
    return { items, nextCursor: hasMore ? items.at(-1)!.id : null, hasMore };
  },
});

async function validateMessageCursor(
  db: Database,
  conversationId: ConversationId,
  before?: MessageId,
) {
  // The cursor may have been deleted since the last page; it must still belong to this conversation.
  if (before) {
    const [cursor] = await db
      .select({ id: conversationMessages.id })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.id, before),
          eq(conversationMessages.conversationId, conversationId),
        ),
      );
    if (!cursor) throw notFound("Message");
  }
}

const delaySecondsSchema = z
  .number()
  .int()
  .refine((v) => v === 0 || (v >= 5 && v <= 30), {
    message: "delaySeconds must be 0 or between 5 and 30",
  })
  .optional()
  .openapi({
    description:
      "Undo-send window in seconds: `0` sends at once, 5 to 30 holds the reply that long so it can be recalled. Ignored when `scheduledAt` is set. Omit to use the workspace's undo-send setting.",
    example: 10,
  });

const replyEmailList = z
  .array(
    z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
  )
  .max(50)
  .optional();

const reply = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/reply",
  operationId: "replyQuillsConversation",
  summary: "Reply to the customer",
  description:
    "Posts a plain-text reply from the caller to the conversation's customer, with up to 10 of the caller's uploads (registered with `POST /files`) attached. Requires the `update` permission.\n\nThe reply goes out at once unless it's held. Pass `scheduledAt` to schedule it (in the future, at most 30 days ahead; otherwise 400), or `delaySeconds` from 5 to 30 for an undo-send window. With neither, the workspace's undo-send setting decides; `delaySeconds: 0` always sends at once. A held reply comes back with `sendStatus: scheduled` and stays hidden from the customer until a background job releases it at its time; until then it can be recalled (`POST /conversation-messages/{messageId}/recall`) or sent early (`POST /conversation-messages/{messageId}/send-now`).\n\nWhen the reply goes out, it reopens a closed conversation (a snoozed one stays snoozed), assigns an unassigned one to the caller, marks the conversation read for the team, sets the first response time if unset, clears a pending auto-close and updates the inbox preview. Records a `message.created` event, or `message.send_scheduled` for a held reply. On an email conversation, delivery mails the reply to the customer after commit.",
  action: "update",
  params: conversationParams,
  body: z.object({
    content: messageText,
    attachmentIds,
    to: replyEmailList,
    cc: replyEmailList,
    bcc: replyEmailList,
    scheduledAt: z.iso.datetime().max(64).optional().openapi({
      description:
        "Time to send the reply, as an ISO 8601 date-time in UTC (ending in `Z`). Must be in the future and at most 30 days ahead. Takes precedence over `delaySeconds`. Omit to send now or after the undo-send window.",
      example: "2026-03-16T08:00:00Z",
    }),
    delaySeconds: delaySecondsSchema,
    followUpActions: actionsInput.optional().openapi({
      description:
        "Up to 20 actions to run after posting the reply. Omit for your current default. An explicit list replaces it and [] skips all follow-ups. Held replies retain this selection until release or recall. Live targets and required close attributes are checked at submission and release. If access or validation fails at release, the reply posts without the batch.",
    }),
  }),
  response: z.object({
    message: messageSchema,
    conversation: conversationItem.openapi({
      description:
        "The conversation after the reply, as the inbox list shows it.",
    }),
  }),
  responseDescription: "The reply and the updated conversation",
  errors: {
    404: "Conversation, upload or action target not found",
    409: "A required attribute is missing or an attribute is archived",
  },
  event: (_input, result, raw) => [
    {
      type:
        result.message.sendStatus === "scheduled"
          ? "message.send_scheduled"
          : "message.created",
      entityType: "conversation_message",
      entityId: result.message.id,
      payload: { conversationId: result.conversation.id },
    },
    ...((raw as { changes?: QuillsChange[] }).changes ?? []),
  ],
  load: ({ workspaceId, body }) =>
    !body.followUpActions ||
    body.followUpActions.some((a) => a.type === "assign_agent")
      ? memberUserIds(workspaceId)
      : Promise.resolve([]),
  handler: async ({ db, actor, params, body, loaded }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    await assertConversationVisible(db, conversation, actor, {
      requireReply: true,
    });
    const followUp = await prepareReplyActions(
      db,
      actor,
      conversation,
      loaded,
      body.followUpActions,
    );
    const scheduledSendAt = await resolveScheduledSendAt(db, {
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
      delaySeconds: body.delaySeconds,
    });
    const recipientMeta =
      body.to || body.cc || body.bcc
        ? {
            ...(body.to ? { to: body.to } : {}),
            ...(body.cc ? { cc: body.cc } : {}),
            ...(body.bcc ? { bcc: body.bcc } : {}),
          }
        : undefined;
    let id: MessageId;
    let changes: QuillsChange[] = [];
    if (scheduledSendAt) {
      const [scheduled] = await db
        .insert(conversationMessages)
        .values({
          conversationId: conversation.id,
          principalId: actor.principalId,
          senderType: "agent",
          content: body.content,
          sendStatus: "scheduled",
          scheduledSendAt,
          ...(recipientMeta ? { metadata: recipientMeta } : {}),
        })
        .returning({ id: conversationMessages.id });
      id = scheduled!.id;
      await attachMessageFiles(db, actor.principalId, id, body.attachmentIds);
      if (followUp)
        await db
          .insert(pendingReplyActions)
          .values({ messageId: id, actions: followUp.actions });
      await enqueueScheduledSendJob(db, id, scheduledSendAt, {
        followUp: Boolean(followUp),
      });
    } else {
      id = await insertReply(
        db,
        actor,
        conversation,
        body.content,
        null,
        body.content,
        recipientMeta,
      );
      await attachMessageFiles(db, actor.principalId, id, body.attachmentIds);
      if (followUp)
        changes = await applyReplyActions(
          db,
          conversation,
          actor.principalId,
          followUp.actions,
          followUp.plan,
        );
    }
    const [deletedDraft] = await db
      .delete(conversationDrafts)
      .where(
        and(
          eq(conversationDrafts.conversationId, conversation.id),
          eq(conversationDrafts.authorPrincipalId, actor.principalId),
        ),
      )
      .returning({ providerDraftId: conversationDrafts.providerDraftId });
    await queueMailboxDraftDelete(
      db,
      conversation.mailboxId,
      deletedDraft?.providerDraftId,
    );
    return {
      changes,
      message: await loadMessage(db, actor, id),
      conversation: await loadConversation(db, conversation.id),
    };
  },
});

async function persistConversationNote(input: {
  db: Database;
  actor: QuillsActor;
  conversationId: ConversationId;
  content: string;
  attachmentIds: FileId[];
  mentioned: Array<{ id: PrincipalId }>;
}) {
  const [message] = await input.db
    .insert(conversationMessages)
    .values({
      conversationId: input.conversationId,
      principalId: input.actor.principalId,
      senderType: "agent",
      isInternal: true,
      content: input.content,
    })
    .returning({
      id: conversationMessages.id,
      createdAt: conversationMessages.createdAt,
    });
  await attachMessageFiles(
    input.db,
    input.actor.principalId,
    message!.id,
    input.attachmentIds,
  );
  if (input.mentioned.length) {
    await input.db.insert(conversationMessageMentions).values(
      input.mentioned.map((teammate) => ({
        conversationMessageId: message!.id,
        principalId: teammate.id,
      })),
    );
  }
  await input.db
    .update(conversations)
    .set({ updatedAt: message!.createdAt })
    .where(eq(conversations.id, input.conversationId));
  return loadMessage(input.db, input.actor, message!.id);
}

const note = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/note",
  operationId: "addQuillsConversationNote",
  summary: "Add an internal note",
  description:
    "Adds a team-only note from the caller to the conversation. It's never sent to the customer and doesn't change the inbox preview, the read state, the status or the assignment; only the conversation's `updatedAt` moves. Up to 10 of the caller's uploads (registered with `POST /files`) can be attached, and up to 20 teammates mentioned. Requires the `comment_internal` or `update` permission. A caller without `update` who belongs to teams can add notes only to conversations assigned to one of those teams. Records a `message.note_created` event; each mentioned teammate is then notified of the mention, in the app and by email, as their notification preferences allow.",
  action: ["comment_internal", "update"],
  allowItemScoped: "comment",
  callerActions: true,
  params: conversationParams,
  body: z.object({
    content: messageText,
    attachmentIds,
    mentionPrincipalIds: z
      .array(flexibleToTypeIdSchema("principal"))
      .max(20)
      .default([])
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Each principal can appear only once",
      )
      .openapi({
        description:
          "Principal IDs of the teammates to mention, up to 20 and each once. Each must be the teammate principal of a current workspace member, or the request fails with 404. Accepts TypeIDs or UUIDs. Defaults to none.",
        example: ["principal_01m8rxy505fewvz41pk221r0d3"],
      }),
  }),
  response: z.object({ message: messageSchema }),
  responseDescription: "The note",
  errors: {
    404: "Conversation not found or not visible to the caller's teams, a mentioned principal is not a current teammate, or an attachment is not one of the caller's unattached uploads",
    409: "Not returned by this route",
  },
  event: (_input, result) => ({
    type: "message.note_created",
    entityType: "conversation_message",
    entityId: result.message.id,
    payload: { conversationId: result.message.conversationId },
  }),
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    body,
    loaded,
    isLimitedCollaborator,
  }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    await assertConversationVisible(db, conversation, actor);
    await assertConversationAccess({
      db,
      workspaceId,
      actor,
      actions,
      conversationId: params.conversationId,
      assignedTeamId: conversation.assignedTeamId,
      mentionCount: body.mentionPrincipalIds.length,
      isLimitedCollaborator,
    });
    const mentioned = await currentTeammates(
      db,
      loaded,
      body.mentionPrincipalIds,
    );
    if (mentioned.length !== body.mentionPrincipalIds.length) {
      throw notFound("Teammate");
    }
    return {
      message: await persistConversationNote({
        db,
        actor,
        conversationId: conversation.id,
        content: body.content,
        attachmentIds: body.attachmentIds,
        mentioned,
      }),
    };
  },
});

/** A message a channel already delivered (or is delivering) cannot change here: the copies would diverge. */
function assertLocal(message: Awaited<ReturnType<typeof findMessage>>) {
  if (
    message.metadata?.githubCommentId ||
    message.metadata?.channelDelivery?.status === "pending"
  )
    throw conflict("A message delivered to an external channel cannot change");
}

const editMessage = defineQuillsRoute({
  method: "patch",
  path: "/conversation-messages/{messageId}",
  operationId: "updateQuillsConversationMessage",
  summary: "Edit your own message",
  description:
    "Replaces the text of a reply or internal note that the caller wrote, and sets `editedAt`. Only the author can edit, and only team-side (`agent`) messages; anyone else gets 403, so nobody rewrites another person's words. The new text is plain: any rich content, such as an embed card, is dropped. Editing the latest customer-visible message updates the inbox preview. A copy already mailed to the customer is not changed, and a message posted to an external channel (a GitHub comment, or a channel delivery still pending) can't be edited. Requires the `update` permission. Records `message.updated`, or `message.note_updated` for a note.",
  action: "update",
  params: messageParams,
  body: z.object({
    content: messageText,
  }),
  response: messageSchema,
  responseDescription: "Edited message",
  errors: {
    404: "Message not found: missing, deleted, recalled or not part of a conversation",
    409: "The message was posted to an external channel (a GitHub comment) or its channel delivery is pending",
  },
  event: ({ params }, result) => ({
    type: result.isInternal ? "message.note_updated" : "message.updated",
    entityType: "conversation_message",
    entityId: params.messageId,
    payload: { conversationId: result.conversationId },
  }),
  handler: async ({ db, actor, params, body }) => {
    const message = await findMessage(db, params.messageId);
    await assertMessageConversationVisible(db, message.conversationId, actor);
    if (
      message.senderType !== "agent" ||
      message.principalId !== actor.principalId
    )
      throw new HTTPException(403, {
        message: "You can only edit your own messages",
      });
    assertLocal(message);
    const now = new Date();
    await db
      .update(conversationMessages)
      .set({
        content: body.content,
        contentJson: null,
        editedAt: now,
        updatedAt: now,
      })
      .where(eq(conversationMessages.id, message.id));
    if (!message.isInternal) await refreshPreview(db, message);
    return loadMessage(db, actor, message.id);
  },
});

/**
 * After an edit or a delete of the latest live customer-visible message, the list preview
 * shows the latest one that is left, so deleted text does not stay in the inbox.
 */
async function refreshPreview(
  db: Database,
  message: { id: MessageId; conversationId: ConversationId },
) {
  const visible = sql`m.conversation_id = ${sql.param(message.conversationId, conversationMessages.conversationId)} and m.deleted_at is null and m.is_internal = false and m.send_status = 'sent' and m.sender_type <> 'system'`;
  await db
    .update(conversations)
    .set({
      lastMessagePreview: sql`(select case when length(m.content) > 140 then left(m.content, 139) || '…' else nullif(m.content, '') end from ${conversationMessages} m where ${visible} order by m.created_at desc, m.id desc limit 1)`,
    })
    .where(
      and(
        eq(conversations.id, message.conversationId),
        sql`not exists (select 1 from ${conversationMessages} m, ${conversationMessages} changed where changed.id = ${sql.param(message.id, conversationMessages.id)} and ${visible} and (m.created_at, m.id) > (changed.created_at, changed.id))`,
      ),
    );
}

const deleteMessage = defineQuillsRoute({
  method: "delete",
  path: "/conversation-messages/{messageId}",
  operationId: "deleteQuillsConversationMessage",
  summary: "Delete a message",
  description:
    "Soft-deletes a customer or teammate message, including an internal note or a held reply. Requires the `delete` permission, also for the caller's own messages. System notices can't be deleted, nor can a message posted to an external channel (a GitHub comment, or a channel delivery still pending). Deleting the latest customer-visible message moves the inbox preview to the latest one left. Records `message.deleted`, or `message.note_deleted` for a note. Deleting the same message again answers 404.",
  action: "delete",
  params: messageParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted message.",
      example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
    }),
    conversationId: z.string().openapi({
      description: "ID of the conversation the message belonged to.",
      example: "conversation_01m8rxy504fewvz40pjgj60e1r",
    }),
    isInternal: z.boolean().openapi({
      description:
        "Whether the deleted message was an internal note or a team-only notice.",
      example: false,
    }),
    deletedAt: responseTimestamp.openapi({
      description: "Time the message was deleted, in ISO 8601 UTC.",
      example: "2026-03-14T10:02:17.000Z",
    }),
  }),
  responseDescription: "Deleted message",
  errors: {
    404: "Message not found: missing, already deleted, recalled or not part of a conversation",
    409: "The message is a system notice, or it was posted to an external channel (a GitHub comment) or its channel delivery is pending",
  },
  event: ({ params }, result) => ({
    type: result.isInternal ? "message.note_deleted" : "message.deleted",
    entityType: "conversation_message",
    entityId: params.messageId,
    payload: { conversationId: result.conversationId },
  }),
  handler: async ({ db, actor, params }) => {
    const message = await findContentMessage(db, params.messageId);
    await assertMessageConversationVisible(db, message.conversationId, actor, {
      requireReply: true,
    });
    assertLocal(message);
    // The state in WHERE makes the second of two parallel deletes a 404.
    const [row] = await db
      .update(conversationMessages)
      .set({
        deletedAt: new Date(),
        deletedByPrincipalId: actor.principalId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversationMessages.id, message.id),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .returning({ deletedAt: conversationMessages.deletedAt });
    if (!row) throw notFound("Message");
    await db
      .delete(pendingReplyActions)
      .where(eq(pendingReplyActions.messageId, message.id));
    if (!message.isInternal) await refreshPreview(db, message);
    return {
      id: message.id,
      conversationId: message.conversationId,
      isInternal: message.isInternal,
      deletedAt: row.deletedAt!,
    };
  },
});

const reactionResult = z.object({
  messageId: z.string().openapi({
    description: "ID of the message.",
    example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
  }),
  conversationId: z.string().openapi({
    description: "ID of the message's conversation.",
    example: "conversation_01m8rxy504fewvz40pjgj60e1r",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether this request added or removed a reaction. False when the caller's reaction was already in the requested state.",
    example: true,
  }),
  reactions: reactionsSchema,
});
const reaction = <M extends "put" | "delete">(method: M) =>
  defineQuillsRoute({
    method,
    path: "/conversation-messages/{messageId}/reactions",
    operationId:
      method === "put"
        ? "setQuillsMessageReaction"
        : "removeQuillsMessageReaction",
    summary:
      method === "put"
        ? "React to a message"
        : "Remove your reaction from a message",
    description:
      method === "put"
        ? "Adds the caller's reaction with the given emoji to a message. Idempotent: reacting again with the same emoji changes nothing. Reactions are team-only; customers never see them. System notices can't take reactions. Requires the `update` permission. Records a `message.reacted` event when the reaction is new."
        : "Removes the caller's reaction with the given emoji from a message. Idempotent: removing a reaction that isn't there changes nothing. Other teammates' reactions stay. Requires the `update` permission. Records a `message.unreacted` event when a reaction was removed.",
    action: "update",
    params: messageParams,
    query: z.object({
      emoji: z.enum(reactionEmojis).openapi({
        description:
          "Reaction emoji: one of 👍, ❤️, 🎉, 😄, 🤔 and 👀. URL-encode it in the query string.",
        example: "👍",
      }),
    }),
    response: reactionResult,
    responseDescription: "The message's reactions after the change",
    errors: {
      404: "Message not found: missing, deleted, recalled or not part of a conversation",
      409: "The message is a system notice, which can't take reactions",
    },
    event: ({ params }, result) =>
      result.changed && {
        type: method === "put" ? "message.reacted" : "message.unreacted",
        entityType: "conversation_message",
        entityId: params.messageId,
        payload: { conversationId: result.conversationId },
      },
    handler: async ({ db, actor, params, query }) => {
      const message = await findContentMessage(db, params.messageId);
      await assertMessageConversationVisible(db, message.conversationId, actor);
      const changed =
        method === "put"
          ? await db
              .insert(conversationMessageReactions)
              .values({
                conversationMessageId: message.id,
                principalId: actor.principalId,
                emoji: query.emoji,
              })
              .onConflictDoNothing()
              .returning({ id: conversationMessageReactions.id })
          : await db
              .delete(conversationMessageReactions)
              .where(
                and(
                  eq(
                    conversationMessageReactions.conversationMessageId,
                    message.id,
                  ),
                  eq(
                    conversationMessageReactions.principalId,
                    actor.principalId,
                  ),
                  eq(conversationMessageReactions.emoji, query.emoji),
                ),
              )
              .returning({ id: conversationMessageReactions.id });
      return {
        messageId: message.id,
        conversationId: message.conversationId,
        changed: changed.length > 0,
        reactions:
          (await reactionsFor(db, actor, [message.id])).get(message.id) ?? [],
      };
    },
  });

const flag = <M extends "put" | "delete">(method: M) =>
  defineQuillsRoute({
    method,
    path: "/conversation-messages/{messageId}/flag",
    operationId:
      method === "put" ? "setQuillsMessageFlag" : "removeQuillsMessageFlag",
    summary:
      method === "put"
        ? "Save a message for later"
        : "Remove a message from saved for later",
    description:
      method === "put"
        ? "Saves a message to the caller's personal saved-for-later list (`GET /conversation-messages/flagged`). Only the caller sees the mark. Idempotent: saving a saved message keeps its original time. System notices can't be saved. Requires the `update` permission. Records no event."
        : "Removes a message from the caller's personal saved-for-later list. Idempotent: removing a message that isn't saved changes nothing. Requires the `update` permission. Records no event.",
    action: "update",
    params: messageParams,
    response: z.object({
      messageId: z.string().openapi({
        description: "ID of the message.",
        example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
      }),
      flaggedAt: nullableResponseTimestamp.openapi({
        description:
          "Time the caller saved the message, in ISO 8601 UTC. Null when it isn't saved, as after a removal.",
        example: "2026-03-14T09:30:12.000Z",
      }),
    }),
    responseDescription: "The caller's saved-for-later state of the message",
    errors: {
      404: "Message not found: missing, deleted, recalled or not part of a conversation",
      409: "The message is a system notice, which can't be saved for later",
    },
    event: {
      none: "A personal saved-for-later marker: no other teammate's view or data changes.",
    },
    handler: async ({ db, actor, params }) => {
      const message = await findContentMessage(db, params.messageId);
      await assertMessageConversationVisible(db, message.conversationId, actor);
      const mine = and(
        eq(conversationMessageFlags.conversationMessageId, message.id),
        eq(conversationMessageFlags.principalId, actor.principalId),
      );
      if (method === "put")
        await db
          .insert(conversationMessageFlags)
          .values({
            conversationMessageId: message.id,
            principalId: actor.principalId,
          })
          .onConflictDoNothing();
      else await db.delete(conversationMessageFlags).where(mine);
      const [row] = await db
        .select({ flaggedAt: conversationMessageFlags.flaggedAt })
        .from(conversationMessageFlags)
        .where(mine);
      return { messageId: message.id, flaggedAt: row?.flaggedAt ?? null };
    },
  });

const flagged = defineQuillsRoute({
  method: "get",
  path: "/conversation-messages/flagged",
  operationId: "listQuillsFlaggedMessages",
  summary: "List your saved-for-later messages",
  description:
    "Lists the conversation messages that the caller saved for later, most recently saved first. Only sent, undeleted messages count: held, recalled and deleted messages are left out. There's no cursor; `limit` caps the list. A caller without the `update` permission who belongs to teams sees only messages of conversations assigned to one of those teams. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  query: z.object({
    limit: pagingNumber(1, 100, 100).openapi({
      description:
        "Maximum number of messages to return, 1 to 100. Defaults to 100.",
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          messageId: z.string().openapi({
            description: "ID of the saved message.",
            example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
          }),
          conversationId: z.string().openapi({
            description: "ID of the message's conversation.",
            example: "conversation_01m8rxy504fewvz40pjgj60e1r",
          }),
          preview: z.string().openapi({
            description:
              "Message text, cut to 140 characters with a trailing `…` when longer.",
            example: "Can you check why my last invoice was charged twice?",
          }),
          isInternal: z.boolean().openapi({
            description:
              "Whether the message is an internal note or a team-only notice.",
            example: false,
          }),
          authorPrincipalId: z.string().nullable().openapi({
            description:
              "Principal ID of the message's author. Null when it has no author.",
            example: "principal_01m8rxy505fewvz41crbgqs67r",
          }),
          flaggedAt: responseTimestamp.openapi({
            description: "Time the caller saved the message, in ISO 8601 UTC.",
            example: "2026-03-14T09:30:12.000Z",
          }),
        }),
      )
      .openapi({
        description: "Saved messages, most recently saved first.",
      }),
  }),
  responseDescription: "Flagged messages",
  errors: {
    404: "Not returned by this route",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, query }) => {
    const allowedTeamIds = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    if (allowedTeamIds !== null && allowedTeamIds.length === 0) {
      return { items: [] };
    }
    const rows = await db
      .select({
        messageId: conversationMessages.id,
        conversationId: conversationMessages.conversationId,
        content: conversationMessages.content,
        isInternal: conversationMessages.isInternal,
        authorPrincipalId: conversationMessages.principalId,
        flaggedAt: conversationMessageFlags.flaggedAt,
      })
      .from(conversationMessageFlags)
      .innerJoin(
        conversationMessages,
        eq(
          conversationMessages.id,
          conversationMessageFlags.conversationMessageId,
        ),
      )
      .innerJoin(
        conversations,
        eq(conversations.id, conversationMessages.conversationId),
      )
      .where(
        and(
          eq(conversationMessageFlags.principalId, actor.principalId),
          isNotNull(conversationMessages.conversationId),
          isNull(conversationMessages.deletedAt),
          eq(conversationMessages.sendStatus, "sent"),
          conversationVisibilitySql(actor.principalId),
          ...(allowedTeamIds !== null
            ? [inArray(conversations.assignedTeamId, allowedTeamIds)]
            : []),
        ),
      )
      .orderBy(desc(conversationMessageFlags.flaggedAt))
      .limit(query.limit);
    return {
      items: rows.map(({ content, conversationId, ...row }) => ({
        ...row,
        conversationId: conversationId!,
        preview: preview(content),
      })),
    };
  },
});

const readState = z.object({
  conversationId: z.string().openapi({
    description: "ID of the conversation.",
    example: "conversation_01m8rxy504fewvz40pjgj60e1r",
  }),
  agentLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "The team's read mark, in ISO 8601 UTC: messages after it count as unread for the team. Shared by all teammates. Null when the team never read the conversation.",
    example: "2026-03-14T09:26:52.999Z",
  }),
  changed: z.boolean().openapi({
    description: "Whether this request moved the read mark.",
    example: true,
  }),
});
const readEvent =
  (read: boolean) =>
  (
    { params }: { params: { conversationId: string } },
    result: z.output<typeof readState>,
  ) =>
    result.changed && {
      type: "conversation.read" as const,
      entityType: "conversation" as const,
      entityId: params.conversationId,
      payload: { read: read ? "true" : "false" },
    };

const markRead = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/read",
  operationId: "markQuillsConversationRead",
  summary: "Mark a conversation read for the team",
  description:
    "Moves the team's read mark to now, so the conversation no longer counts as unread for the team. The mark is shared by all teammates, not kept per person. The customer's read mark is not touched. Always answers `changed: true`. Requires the `update` permission. Records a `conversation.read` event.",
  action: "update",
  params: conversationParams,
  response: readState,
  responseDescription: "Read state",
  errors: {
    404: "Conversation not found",
    409: "Not returned by this route",
  },
  event: readEvent(true),
  handler: async ({ db, actor, params }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    await assertConversationVisible(db, conversation, actor);
    const [row] = await db
      .update(conversations)
      .set({ agentLastReadAt: new Date() })
      .where(eq(conversations.id, conversation.id))
      .returning({ agentLastReadAt: conversations.agentLastReadAt });
    await queueMailboxStateSync(db, conversation.mailboxId, {
      kind: "read",
      conversationId: conversation.id,
      read: true,
    });
    return {
      conversationId: conversation.id,
      agentLastReadAt: row!.agentLastReadAt,
      changed: true,
    };
  },
});

const markUnread = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/unread",
  operationId: "markQuillsConversationUnreadFromMessage",
  summary: "Mark a conversation unread from a message (or whole thread)",
  description:
    "Moves the team's read mark to just before the given message, or clears it when `messageId` is omitted, so that message and every later one count as unread for the team. The mark only moves back, never forward: when it's already earlier, or the team never read the conversation, nothing changes and `changed` is false. Requires the `update` permission. Records a `conversation.read` event when the mark moved.",
  action: "update",
  params: conversationParams,
  body: z.object({
    messageId: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
      description:
        "Optional ID of the first message to mark unread. Omit to mark the whole thread unread. Accepts the TypeID or its UUID.",
      example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
    }),
  }),
  response: readState,
  responseDescription: "Read state",
  errors: {
    404: "Conversation not found, or the message is not a live message of this conversation",
    409: "Not returned by this route",
  },
  event: readEvent(false),
  handler: async ({ db, actor, params, body }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    await assertConversationVisible(db, conversation, actor);
    if (!body.messageId) {
      const moved = await db
        .update(conversations)
        .set({ agentLastReadAt: null })
        .where(
          and(
            eq(conversations.id, conversation.id),
            isNotNull(conversations.agentLastReadAt),
          ),
        )
        .returning({ agentLastReadAt: conversations.agentLastReadAt });
      if (moved.length > 0) {
        await queueMailboxStateSync(db, conversation.mailboxId, {
          kind: "read",
          conversationId: conversation.id,
          read: false,
        });
      }
      return {
        conversationId: conversation.id,
        agentLastReadAt: null,
        changed: moved.length > 0,
      };
    }
    const message = await findMessage(db, body.messageId);
    if (message.conversationId !== conversation.id) throw notFound("Message");
    const anchor = sql`((select ${conversationMessages.createdAt} from ${conversationMessages} where ${eq(conversationMessages.id, message.id)}) - interval '1 microsecond')`;
    const moved = await db
      .update(conversations)
      .set({ agentLastReadAt: anchor })
      .where(
        and(
          eq(conversations.id, conversation.id),
          sql`${conversations.agentLastReadAt} > ${anchor}`,
        ),
      )
      .returning({ agentLastReadAt: conversations.agentLastReadAt });
    if (moved.length > 0) {
      await queueMailboxStateSync(db, conversation.mailboxId, {
        kind: "read",
        conversationId: conversation.id,
        read: false,
      });
    }
    return {
      conversationId: conversation.id,
      agentLastReadAt:
        moved[0]?.agentLastReadAt ?? conversation.agentLastReadAt,
      changed: moved.length > 0,
    };
  },
});

const recallMessage = defineQuillsRoute({
  method: "post",
  path: "/conversation-messages/{messageId}/recall",
  operationId: "recallQuillsScheduledMessage",
  summary: "Recall a held reply before it's sent",
  description:
    "Cancels a reply that is still held for undo-send or a scheduled send, on a conversation or a ticket. The message becomes `recalled` and leaves the thread, its pending send job is cancelled, and its files are detached so they can be attached again. The response returns the text and file IDs so the composer can restore the draft. Only the sender or a caller with the `manage_settings` permission may recall a reply (403 otherwise); the route itself requires the `update` permission. Idempotent: recalling a recalled reply answers `changed: false` and records nothing. A reply that already went out answers 409. Records a `message.send_recalled` event.",
  action: "update",
  callerActions: true,
  params: messageParams,
  response: z.object({
    recalled: z.literal(true).openapi({
      description: "Always `true`.",
      example: true,
    }),
    changed: z.boolean().openapi({
      description:
        "Whether this request recalled the reply. False when it was already recalled.",
      example: true,
    }),
    messageId: z.string().openapi({
      description: "ID of the recalled message.",
      example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
    }),
    conversationId: z.string().nullable().openapi({
      description:
        "ID of the conversation the reply belongs to. Null for a reply on a ticket thread.",
      example: "conversation_01m8rxy504fewvz40pjgj60e1r",
    }),
    ticketId: z.string().nullable().openapi({
      description:
        "ID of the ticket whose thread the reply belongs to. Null for a conversation reply.",
      example: null,
    }),
    content: z.string().openapi({
      description: "Text of the recalled reply, to restore in the composer.",
      example:
        "Thanks for the details. I've reset your invite, so please try the link again.",
    }),
    attachmentIds: z.array(z.string()).openapi({
      description:
        "IDs of the files the reply carried, now detached and free to attach again. Empty when it had none, and on a repeat recall.",
      example: ["file_01m8rxy505fewvz41w7gqgp4p1"],
    }),
  }),
  responseDescription: "The recalled draft payload",
  errors: {
    404: "Message not found or deleted",
    409: "The reply was already sent (or was never held), so it can't be recalled",
  },
  event: (_input, result) =>
    result.changed && {
      type: "message.send_recalled",
      entityType: "conversation_message",
      entityId: result.messageId,
      payload: {
        ...(result.conversationId && { conversationId: result.conversationId }),
        ...(result.ticketId && { ticketId: result.ticketId }),
      },
    },
  handler: ({ db, actor, actions, params }) =>
    recallScheduledMessage(
      db,
      actor,
      actions.has("manage_settings"),
      params.messageId,
    ),
});

const sendMessageNow = defineQuillsRoute({
  method: "post",
  path: "/conversation-messages/{messageId}/send-now",
  operationId: "sendQuillsScheduledMessageNow",
  summary: "Send a held reply now",
  description:
    "Releases a reply held for undo-send or a scheduled send right away: it becomes `sent`, its `createdAt` moves to now and its pending send job is cancelled. On a conversation the release reopens a closed conversation, assigns an unassigned one to the sender, marks it read for the team and updates the inbox preview. On a ticket it subscribes the sender, and a reply-all on a tracker ticket copies the reply to the linked tickets. Only the sender or a caller with the `manage_settings` permission may do this (403 otherwise); the route itself requires the `update` permission. A reply that already went out or was recalled answers `released: false` and nothing changes. When released, records `ticket.replied` for a reply sent through a ticket, else `message.created`.",
  action: "update",
  callerActions: true,
  params: messageParams,
  response: z.object({
    released: z.boolean().openapi({
      description:
        "Whether this request released the reply. False when it was no longer held: already sent or recalled.",
      example: true,
    }),
    messageId: z.string().openapi({
      description: "ID of the message.",
      example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
    }),
    conversationId: z.string().nullable().openapi({
      description:
        "ID of the conversation the reply belongs to. Null for a reply on a ticket thread.",
      example: "conversation_01m8rxy504fewvz40pjgj60e1r",
    }),
    ticketId: z.string().nullable().openapi({
      description:
        "ID of the ticket the reply belongs to or was sent through. Null when there is none.",
      example: null,
    }),
  }),
  responseDescription: "Release outcome",
  errors: {
    404: "Message not found or deleted",
    409: "Not returned by this route",
  },
  event: (_input, result, raw) => {
    if (!result.released) return false;
    if (result.ticketId) {
      const payload: Record<string, string> = { messageId: result.messageId };
      if ((raw as { replyAll?: boolean })?.replyAll) payload.replyAll = "true";
      return {
        type: "ticket.replied" as const,
        entityType: "ticket" as const,
        entityId: result.ticketId,
        payload,
      };
    }
    if (result.conversationId) {
      const { followUp } = raw as Awaited<
        ReturnType<typeof releaseScheduledMessage>
      >;
      const payload: Record<string, string> = {
        conversationId: result.conversationId,
      };
      if (followUp) payload.followUp = followUp.status;
      return [
        {
          type: "message.created",
          entityType: "conversation_message",
          entityId: result.messageId,
          payload,
        },
        ...(followUp?.changes ?? []),
      ];
    }
    return false;
  },
  prepare: ({ db, params }) => pendingSender(db, params.messageId),
  call: loadReleasePermissions,
  handler: async ({ db, actor, actions, params, called }) => {
    return releaseScheduledMessage(db, params.messageId, {
      caller: { actor, canManage: actions.has("manage_settings") },
      access: called,
    });
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listMessages)
  .openapi(...reply)
  .openapi(...note)
  .openapi(...flagged)
  .openapi(...editMessage)
  .openapi(...deleteMessage)
  .openapi(...recallMessage)
  .openapi(...sendMessageNow)
  .openapi(...reaction("put"))
  .openapi(...reaction("delete"))
  .openapi(...flag("put"))
  .openapi(...flag("delete"))
  .openapi(...markRead)
  .openapi(...markUnread);
