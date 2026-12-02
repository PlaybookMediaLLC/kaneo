import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  dispatchProviderSendOnly,
  queueMailboxStateSync,
  recordDeliveryStatusInTx,
} from "../framework/mailbox-bridge";
import { outboundMessageId } from "../framework/signed";
import {
  conversationItem,
  conversationParams,
  findConversation,
  loadConversation,
  messageParams,
} from "../support/conversation-model";
import { findMessage } from "../support/message-model";
import { assertConversationVisible } from "../support/visibility";
import { getMessageRawEml, reprocessMessageRawEml } from "./raw-message-routes";
import { buildRetryOutbound } from "./service";

async function latestExternalIds(
  db: Database,
  conversationId: (typeof conversations.$inferSelect)["id"],
) {
  const [msg] = await db
    .select({
      externalMessageId: conversationMessages.externalMessageId,
      externalThreadId: conversationMessages.externalThreadId,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        isNotNull(conversationMessages.externalMessageId),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(1);
  return msg ?? null;
}

const moveConversation = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/move",
  operationId: "moveQuillsConversationFolder",
  summary:
    "Move a conversation between inbox, archive, and spam (synced two-way)",
  action: "update",
  params: conversationParams,
  body: z.object({ folderRole: z.enum(["inbox", "archive", "spam"]) }),
  response: z.object({ conversation: conversationItem }),
  responseDescription: "Updated conversation",
  errors: { 403: "Insufficient permission", 404: "Conversation not found" },
  event: ({ params, body }) => ({
    type: "conversation.moved",
    entityType: "conversation",
    entityId: params.conversationId,
    payload: { folderRole: body.folderRole },
  }),
  handler: async ({ db, actor, params, body }) => {
    const conv = await findConversation(db, params.conversationId, true);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const now = new Date();
    const patch =
      body.folderRole === "spam"
        ? {
            status: "closed" as const,
            endReason: "spam" as const,
            resolvedAt: now,
            archivedAt: null,
            mailboxFolderRole: "spam" as const,
            aiExcluded: true,
            updatedAt: now,
          }
        : body.folderRole === "archive"
          ? {
              archivedAt: now,
              mailboxFolderRole: "archive" as const,
              updatedAt: now,
            }
          : {
              status: "open" as const,
              endReason: null,
              resolvedAt: null,
              archivedAt: null,
              mailboxFolderRole: "inbox" as const,
              updatedAt: now,
            };
    await db
      .update(conversations)
      .set(patch)
      .where(eq(conversations.id, conv.id));
    await queueMailboxStateSync(db, conv.mailboxId, {
      kind: "move",
      conversationId: conv.id,
      folderRole: body.folderRole,
    });
    return { conversation: await loadConversation(db, conv.id) };
  },
});

const starConversation = defineQuillsRoute({
  method: "put",
  path: "/conversations/{conversationId}/star",
  operationId: "starQuillsConversation",
  summary:
    "Star or unstar a conversation (synced two-way to connected mailbox)",
  action: "update",
  params: conversationParams,
  body: z.object({ starred: z.boolean() }),
  response: z.object({ conversation: conversationItem }),
  responseDescription: "Updated conversation",
  errors: { 403: "Insufficient permission", 404: "Conversation not found" },
  event: ({ params, body }) => ({
    type: "conversation.starred",
    entityType: "conversation",
    entityId: params.conversationId,
    payload: { starred: body.starred ? "true" : "false" },
  }),
  handler: async ({ db, actor, params, body }) => {
    const conv = await findConversation(db, params.conversationId, true);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    await db
      .update(conversations)
      .set({ isStarred: body.starred, updatedAt: new Date() })
      .where(eq(conversations.id, conv.id));
    await queueMailboxStateSync(db, conv.mailboxId, {
      kind: "star",
      conversationId: conv.id,
      starred: body.starred,
    });
    return { conversation: await loadConversation(db, conv.id) };
  },
});

async function loadRetryableMessage(
  db: Database,
  conversationId: typeof conversations.$inferSelect.id,
  messageId: typeof conversationMessages.$inferSelect.id,
) {
  const [msgRow] = await db
    .select({
      id: conversationMessages.id,
      senderType: conversationMessages.senderType,
      isInternal: conversationMessages.isInternal,
      content: conversationMessages.content,
      metadata: conversationMessages.metadata,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.id, messageId),
        eq(conversationMessages.conversationId, conversationId),
      ),
    )
    .limit(1);
  if (!msgRow) throw new HTTPException(404, { message: "Message not found" });
  if (
    msgRow.isInternal ||
    msgRow.senderType !== "agent" ||
    msgRow.metadata?.channelDelivery?.status !== "failed"
  ) {
    throw new HTTPException(400, {
      message:
        "Only failed outbound email replies can be retried through the mailbox.",
    });
  }
  return msgRow;
}

const retryMessageSend = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/messages/{messageId}/retry",
  operationId: "retryQuillsConversationMessageSend",
  summary:
    "Retry sending a failed outbound email message on a connected mailbox",
  action: "update",
  params: conversationParams.extend(messageParams.shape),
  response: z.object({ sent: z.boolean(), messageId: z.string().nullable() }),
  responseDescription: "Retry send outcome",
  errors: {
    400: "Message cannot be retried",
    403: "Insufficient permission",
    404: "Conversation or message not found",
  },
  event: { none: "Retries outbound delivery for an existing message" },
  prepare: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId);
    await assertConversationVisible(db, conv, actor, { requireReply: true });
    const msg = await findMessage(db, params.messageId);
    if (msg.conversationId !== conv.id) {
      throw new HTTPException(404, { message: "Message not found" });
    }
    if (!conv.mailboxId) {
      throw new HTTPException(400, {
        message: "Only connected-mailbox messages support provider retry.",
      });
    }
    const [mailbox] = await db
      .select()
      .from(emailMailboxes)
      .where(eq(emailMailboxes.id, conv.mailboxId))
      .limit(1);
    if (!mailbox || mailbox.status === "disconnected") {
      throw new HTTPException(400, {
        message: "Connected mailbox is disconnected.",
      });
    }
    const msgRow = await loadRetryableMessage(db, conv.id, msg.id);
    const ext = await latestExternalIds(db, conv.id);
    return {
      conversationId: conv.id,
      messageId: msg.id,
      mailbox,
      outbound: buildRetryOutbound({
        mailboxEmail: mailbox.emailAddress,
        conv,
        msg: msgRow,
        mintedMessageId:
          outboundMessageId(msg.id) ?? `<${msg.id}@mail.invalid>`,
        externalThreadId: ext?.externalThreadId,
      }),
    };
  },
  call: async (prepared, { workspaceId }) => {
    const sent = await dispatchProviderSendOnly({
      workspaceId,
      mailbox: prepared.mailbox,
      outbound: prepared.outbound,
    });
    return {
      ...sent,
      mailboxId: prepared.mailbox.id,
      minted: prepared.outbound.messageId,
    };
  },
  handler: async ({ db, params, called }) => {
    await recordDeliveryStatusInTx(db, {
      conversationId: params.conversationId,
      messageId: params.messageId,
      mailboxId: called.mailboxId,
      status: "sent",
      rfcMessageId: called.rfcMessageId,
      externalMessageId: called.externalMessageId,
      externalThreadId: called.externalThreadId,
    });
    return {
      sent: true,
      messageId: called.rfcMessageId
        ? `<${called.rfcMessageId}>`
        : called.minted,
    };
  },
});

export const mailboxActionsRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...moveConversation)
  .openapi(...starConversation)
  .openapi(...retryMessageSend)
  .openapi(...getMessageRawEml)
  .openapi(...reprocessMessageRawEml);
