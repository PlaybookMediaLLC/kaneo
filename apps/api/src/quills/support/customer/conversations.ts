import {
  productSelector,
  productRoute,
  productById,
} from "../../products/model";
import {
  widgetDispatch,
  customerMessageEvents,
} from "../../assistant/engine/widget-turn";
import { assistantReplyEvent } from "../assistant-handoff";
import type { QuillsChange } from "../../framework/define-route";
import { recordAssistantFeedback } from "./assistant-feedback";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { createId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
} from "../../../openapi";
import { assistantInvolvements } from "../../../database/quills/schema/assistant";
import {
  principal,
  settings,
  user as customer,
} from "../../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { files } from "../../../database/quills/schema/files";
import { looksLikeSpam } from "../../feedback/content-checks";
import {
  challengeInputSchema,
  enforceWidgetAntiSpam,
  isTrustedSender,
} from "../../framework/anti-spam";
import { defineQuillsRoute } from "../../framework/define-route";
import { createDownload } from "../../framework/files";
import { widgetMetadata } from "../../portal/feedback/posts";
import { CUSTOMER_SOURCES } from "../../portal/feedback/attachments";
import { attachmentIds, attachMessageFiles } from "../message-attachments";
import {
  claimReceipt,
  conversationParams,
  cursorMessage,
  customerConversationSchema,
  customerMessageSchema,
  idempotencyKey,
  insertVisitorMessage,
  isTyping,
  messageText,
  notFound,
  ownConversation,
  recordCsat,
  requireSurface,
  selectCustomerMessages,
  signalTyping,
  toConversations,
  toMessages,
  unreadTotal,
  type ConversationId,
  type Customer,
  type MessageId,
  type PrincipalId,
} from "./model";
import { sendAwayReply } from "../away-reply";
import { rememberSender } from "../ip-blocks";
import { readReopenPolicy } from "../support-settings";
import { posts } from "../../../database/quills/schema/posts";
import { HTTPException } from "hono/http-exception";

// The customer's own conversations, for the widget (`/widget/...`, widget session) and the portal
// (`/support/...`, Kaneo session). Messages are plain text. Replies and notices reach the customer
// through these reads; the delivery worker only signals that something changed.

const keyConflict =
  "The idempotency key was used for a different message, or its 7-day receipt has expired";
const sent = z.object({
  message: customerMessageSchema,
  conversation: customerConversationSchema,
  /** True when this key already sent the message: nothing new was written. */
  replayed: z.boolean().openapi({
    description:
      "Whether this request repeated an earlier one with the same idempotency key. When true, nothing new was written and the response describes the first request's message.",
    example: false,
  }),
});
const PAGE = 30;
/** The widget's host-page context, kept with the visitor's message. */
const messageMetadata = widgetMetadata.describe(
  "Context from the host page, such as pageUrl and browser, and keys that the host app set with the widget's metadata command: up to 20 keys of 1 to 64 characters, each value up to 500 characters. Stored with the message for the team; never returned to the visitor.",
);
/** What a receipt hashes: the text and the attached files, so a retry with other files is a conflict. */
const receiptText = (body: {
  content: string;
  attachmentIds: readonly string[];
}) =>
  body.attachmentIds.length
    ? `${body.content}\u0000${body.attachmentIds.join(",")}`
    : body.content;
async function needsFollowUp(
  db: Parameters<typeof ownConversation>[0],
  conversation: Awaited<ReturnType<typeof ownConversation>>,
) {
  if (conversation.status !== "closed" || conversation.endReason === "spam")
    return false;
  const policy = await readReopenPolicy(db);
  if (policy.mode !== "within_days") return policy.mode === "never_link_new";
  const closed =
    conversation.resolvedAt ??
    conversation.updatedAt ??
    conversation.lastMessageAt;
  return (
    !!closed && Date.now() - closed.getTime() > policy.windowDays * 86400000
  );
}

const metadataOf = (body: object) =>
  (body as { metadata?: Record<string, string> }).metadata;

// Description text that differs by audience, looked up once per audience.
const audienceText = {
  widget: {
    off: "the widget's messenger tab is off",
    access:
      "Called by the embedded widget with its visitor session as a Bearer token (401 without a live session). 404 while the widget's messenger tab is off. 403 for a blocked visitor or a host origin that the widget doesn't allow.",
    writeNote: "",
    startSpam:
      " The widget's anti-spam settings can require a solved `challenge` (403 without a valid one) and apply their own per-address, per-visitor and per-workspace limits (429).",
    startOff: "The widget's messenger tab is off",
  },
  portal: {
    off: "the portal or its support is off",
    access:
      "Called by a customer signed in to the portal with their session (401 when signed out). 404 while the portal or its support is off; 403 when a private portal doesn't admit the caller or the customer is blocked.",
    writeNote: " Creates the caller's customer profile on first use.",
    startSpam: "",
    startOff: "The portal or its support is off",
  },
} satisfies Record<Customer, Record<string, string>>;

/** Builds the conversation routes of one customer audience. */
export function conversationRoutes(audience: Customer) {
  const widget = audience === "widget";
  const base = widget ? "/widget" : "/support";
  const name = (forWidget: string, forPortal: string) =>
    widget ? forWidget : forPortal;
  const who = widget ? "the widget visitor" : "the signed-in customer";
  // Portal writes create the account's customer profile; a widget session already has one.
  const writer = widget ? {} : { ensureCustomer: true };
  // Description text shared by this audience's routes.
  const text = audienceText[audience];
  const { off, access } = text;
  const writeAccess = `${access} Writes from a blocked IP address also get 403.${text.writeNote}`;
  const limited = (attempts: number) =>
    `Limited to ${attempts} attempts per 10 minutes per client IP address, failed ones included (429).`;
  const ownMissing = `Conversation not found or not the caller's, or ${off}`;

  async function loadSent(
    db: Parameters<typeof ownConversation>[0],
    me: PrincipalId,
    {
      conversationId,
      messageId,
      claimed,
    }: {
      conversationId: ConversationId;
      messageId: MessageId;
      claimed: boolean;
    },
  ) {
    const replayed = !claimed;
    const conversation = await ownConversation(db, me, conversationId);
    const [row] = await selectCustomerMessages(
      db,
      me,
      eq(conversationMessages.id, messageId),
    );
    if (!row) throw notFound("Message");
    // Read the customer state after reserving the turn so the send response includes it.
    const dispatch = claimed
      ? await widgetDispatch(db, conversation, messageId)
      : undefined;
    return {
      message: toMessages([row])[0]!,
      conversation: (await toConversations(db, me, [conversation]))[0]!,
      replayed,
      dispatch,
    };
  }

  const list = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/conversations`,
    operationId: name(
      "listQuillsWidgetConversations",
      "listQuillsMyConversations",
    ),
    summary: `List the conversations of ${who}`,
    description: `Lists the caller's own conversations, most recent activity (\`lastMessageAt\`) first, with each one's unread count. Pages with \`cursor\` and \`limit\`; \`nextCursor\` is null on the last page. A caller without a customer profile yet gets an empty list. ${access}`,
    action: "read",
    query: z.object({
      product: productSelector,
      cursor: flexibleToTypeIdSchema("conversation").optional().openapi({
        description:
          "ID of the last conversation on the previous page; the page starts after it. Must be one of the caller's conversations (404 otherwise). Accepts the TypeID or its UUID. Omit for the first page.",
        example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
      }),
      limit: pagingNumber(1, 50, 20).openapi({
        description:
          "Maximum number of conversations to return, from 1 to 50. Defaults to 20.",
        example: 20,
      }),
    }),
    response: z.object({
      items: z.array(customerConversationSchema).openapi({
        description: "The caller's conversations on this page.",
      }),
      nextCursor: z.string().nullable().openapi({
        description:
          "Value of `cursor` for the next page: the ID of the last conversation here. Null on the last page.",
        example: null,
      }),
    }),
    responseDescription: "One page of the caller's conversations",
    errors: {
      404: `Cursor conversation not found or not the caller's, or ${off}`,
    },
    handler: async ({ db, caller, query }) => {
      await requireSurface(db, audience, caller, "messenger");
      const destination = query.product
        ? await productRoute(db, query.product)
        : undefined;
      const me = caller.principalId;
      if (!me) return { items: [], nextCursor: null };
      // The cursor must be the caller's own conversation.
      if (query.cursor) {
        const cursor = await ownConversation(db, me, query.cursor);
        if (destination && cursor.productId !== destination.id)
          throw notFound("Conversation");
      }
      const keys = sql`${conversations.lastMessageAt}, ${conversations.id}`;
      const rows = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.visitorPrincipalId, me),
            eq(conversations.visibility, "shared"),
            destination
              ? eq(conversations.productId, destination.id)
              : undefined,
            query.cursor
              ? sql`(${keys}) < (select ${keys} from ${conversations} where ${eq(conversations.id, query.cursor)})`
              : undefined,
          ),
        )
        .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
        .limit(query.limit + 1);
      const items = await toConversations(db, me, rows.slice(0, query.limit));
      return {
        items,
        nextCursor: rows.length > query.limit ? items.at(-1)!.id : null,
      };
    },
  });

  const messagesResponse = z.object({
    items: z.array(customerMessageSchema).openapi({
      description: "Messages on this page, oldest first.",
    }),
    hasMore: z.boolean().openapi({
      description:
        "Whether more messages exist past this page: newer ones for an `after` read, older ones otherwise.",
      example: false,
    }),
  });

  /** One page in reading order. `after` reads newer messages, else the latest or those `before`. */
  async function page(
    db: Parameters<typeof ownConversation>[0],
    me: PrincipalId,
    conversationId: ConversationId,
    cursor: { before?: MessageId; after?: MessageId },
    limit: number,
  ) {
    const keys = sql`(${conversationMessages.createdAt}, ${conversationMessages.id})`;
    const at = async (id: MessageId) => {
      await cursorMessage(db, conversationId, id);
      return sql`(select ${conversationMessages.createdAt}, ${conversationMessages.id} from ${conversationMessages} where ${eq(conversationMessages.id, id)})`;
    };
    const newer = Boolean(cursor.after);
    if (cursor.after) await cursorMessage(db, conversationId, cursor.after);
    const rows = await selectCustomerMessages(
      db,
      me,
      and(
        eq(conversationMessages.conversationId, conversationId),
        // created_at is the writer's transaction start, so a message that commits after the
        // cursor can carry an earlier time. `after` also returns the 30 seconds before the
        // cursor; the client merges by message ID.
        cursor.after
          ? sql`${conversationMessages.createdAt} > (select ${conversationMessages.createdAt} - interval '30 seconds' from ${conversationMessages} where ${eq(conversationMessages.id, cursor.after)}) and ${conversationMessages.id} <> ${sql.param(cursor.after, conversationMessages.id)}`
          : undefined,
        cursor.before ? sql`${keys} < ${await at(cursor.before)}` : undefined,
      ),
    )
      .orderBy(
        ...(newer
          ? [conversationMessages.createdAt, conversationMessages.id]
          : [
              desc(conversationMessages.createdAt),
              desc(conversationMessages.id),
            ]),
      )
      .limit(limit + 1);
    const items = toMessages(rows.slice(0, limit));
    return {
      items: newer ? items : items.reverse(),
      hasMore: rows.length > limit,
    };
  }

  const get = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/conversations/{conversationId}`,
    operationId: name("getQuillsWidgetConversation", "getQuillsMyConversation"),
    summary: `Get a conversation of ${who} with its latest messages`,
    description: `Returns one of the caller's conversations with its latest 30 customer-visible messages, oldest first. When \`hasMore\` is true, older messages exist: page back with the messages route and \`before\`. \`teamTyping\` is true for 8 seconds after a teammate signals typing. ${access}`,
    action: "read",
    params: conversationParams,
    response: z.object({
      conversation: customerConversationSchema,
      messages: z.array(customerMessageSchema).openapi({
        description: "The latest 30 messages, oldest first.",
      }),
      hasMore: z.boolean().openapi({
        description: "Whether older messages exist before `messages`.",
        example: false,
      }),
      teamTyping: z.boolean().openapi({
        description:
          "Whether a teammate is typing: true for 8 seconds after a teammate's latest typing signal.",
        example: false,
      }),
    }),
    responseDescription: "The conversation",
    errors: { 404: ownMissing },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId;
      const conversation = await ownConversation(db, me, params.conversationId);
      const { items, hasMore } = await page(db, me!, conversation.id, {}, PAGE);
      return {
        conversation: (await toConversations(db, me!, [conversation]))[0]!,
        messages: items,
        hasMore,
        teamTyping: await isTyping(db, conversation.id, "agent"),
      };
    },
  });

  const file = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/conversations/{conversationId}/files/{fileId}`,
    operationId: name(
      "getQuillsWidgetConversationFile",
      "getQuillsMyConversationFile",
    ),
    summary: `Get a file of a conversation of ${who} and a short-lived download URL`,
    description: `Returns a file attached to a customer-visible message of one of the caller's conversations, with a short-lived download URL. Files of internal notes, of deleted messages and of other conversations answer 404. The URL opens images inline and downloads other files. ${access}`,
    action: "read",
    params: conversationParams.extend({
      fileId: flexibleToTypeIdSchema("file").openapi({
        description:
          "File ID, from a message's `attachments[].fileId`. Accepts the TypeID or its UUID.",
        example: "file_01m8rzbs0tfk1asn0bv9at97rj",
      }),
    }),
    response: z.object({
      id: z.string().openapi({
        description: "File ID.",
        example: "file_01m8rzbs0tfk1asn0bv9at97rj",
      }),
      name: z.string().openapi({
        description: "File name.",
        example: "invoice-2026-03.pdf",
      }),
      contentType: z.string().openapi({
        description: "MIME type of the file.",
        example: "application/pdf",
      }),
      size: z.number().openapi({
        description: "File size in bytes.",
        example: 48213,
      }),
      downloadUrl: z.string().openapi({
        description:
          "Signed URL that downloads the file until `downloadExpiresAt`. Needs no other credential, so don't share it.",
        example:
          "https://files.example.com/download/invoice-2026-03.pdf?signature=fake-signature",
      }),
      downloadExpiresAt: responseTimestamp.openapi({
        description: "Time `downloadUrl` stops working, in ISO 8601 UTC.",
        example: "2026-03-14T09:31:53.000Z",
      }),
    }),
    responseDescription: "The file",
    errors: { 404: `Conversation or file not found, or ${off}` },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "messenger");
      const conversation = await ownConversation(
        db,
        caller.principalId,
        params.conversationId,
      );
      const [row] = await db
        .select({
          id: files.id,
          name: files.name,
          contentType: files.contentType,
          size: files.size,
          storageKey: files.storageKey,
        })
        .from(files)
        .innerJoin(
          conversationMessages,
          eq(conversationMessages.id, files.messageId),
        )
        .where(
          and(
            eq(files.id, params.fileId),
            eq(files.kind, "attachment"),
            isNull(files.deletedAt),
            eq(conversationMessages.conversationId, conversation.id),
            eq(conversationMessages.isInternal, false),
            eq(conversationMessages.sendStatus, "sent"),
            isNull(conversationMessages.deletedAt),
          ),
        )
        .limit(1);
      if (!row) throw notFound("File");
      const { id, name, contentType, size } = row;
      return { id, name, contentType, size, ...(await createDownload(row)) };
    },
  });

  const listMessages = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/conversations/{conversationId}/messages`,
    operationId: name(
      "listQuillsWidgetConversationMessages",
      "listQuillsMyConversationMessages",
    ),
    summary: `List the messages of a conversation of ${who}`,
    description: `Lists the customer-visible messages of one of the caller's conversations, oldest first. Without a cursor, returns the latest messages. \`before\` pages back to older messages. \`after\` returns newer messages and also those from the 30 seconds before the cursor, because a message that commits late can carry an earlier time: merge by message ID. A client without a push channel polls with \`after\` to catch up. Each cursor must be a message of this conversation (404 otherwise). ${access}`,
    action: "read",
    params: conversationParams,
    query: z.object({
      before: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
        description:
          "ID of a message of this conversation; returns the messages before it. Accepts the TypeID or its UUID.",
        example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
      }),
      after: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
        description:
          "ID of a message of this conversation; returns the messages after it, plus those written in the 30 seconds before it (never the cursor message itself). Accepts the TypeID or its UUID.",
        example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
      }),
      limit: pagingNumber(1, 100, PAGE).openapi({
        description:
          "Maximum number of messages to return, from 1 to 100. Defaults to 30.",
        example: 30,
      }),
    }),
    response: messagesResponse,
    responseDescription: "One page of messages",
    errors: { 404: `Conversation or cursor message not found, or ${off}` },
    handler: async ({ db, caller, params, query }) => {
      await requireSurface(db, audience, caller, "messenger");
      const conversation = await ownConversation(
        db,
        caller.principalId,
        params.conversationId,
      );
      return page(db, caller.principalId!, conversation.id, query, query.limit);
    },
  });

  const start = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations`,
    operationId: name(
      "startQuillsWidgetConversation",
      "startQuillsMyConversation",
    ),
    summary: `Start a conversation as ${who}`,
    description: `Starts a conversation with the caller's first message and returns both. The first 140 characters of the message become the subject. When the workspace's away reply is on and the team is away (outside office hours or with no teammate online), posts the away reply. A message that looks like spam, from a sender who isn't on the workspace's trusted list, creates the conversation already closed as spam, with no away reply.${text.startSpam} Idempotent by \`idempotencyKey\`: a retry with the same key and text returns the first result with \`replayed: true\`. Records a \`conversation.created\` event, except on a replay. ${limited(widget ? 500 : 20)} ${writeAccess}`,
    action: "create",
    rateLimit: { limit: widget ? 500 : 20, windowSeconds: 600 },
    body: z.object({
      product: productSelector,
      content: messageText,
      idempotencyKey,
      /** The visitor's own uploads (POST /uploads, then /files), at most 10. */
      attachmentIds,
      ...(widget && {
        metadata: messageMetadata,
        challenge: challengeInputSchema.optional(),
      }),
    }),
    response: sent,
    responseDescription: "The new conversation and its first message",
    errors: {
      404: `${text.startOff}, or an attachment isn't one of the caller's unattached uploads`,
      409: keyConflict,
      ...(widget && {
        403: "Anti-spam challenge required (`CHALLENGE_REQUIRED`) or invalid (`CHALLENGE_INVALID`), host origin not allowed, or visitor or IP address blocked",
      }),
    },
    event: (_input, result, raw) =>
      !result.replayed &&
      customerMessageEvents(
        raw,
        result.message.id,
        result.conversation.id,
        true,
      ),
    handler: async ({ db, workspaceId, caller, body, request }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId!;
      const destination = body.product
        ? await productRoute(db, body.product)
        : undefined;
      const [cfgRow] = await db
        .select({
          widgetConfig: settings.widgetConfig,
          spamFilterConfig: settings.spamFilterConfig,
        })
        .from(settings)
        .limit(1);
      const receipt = await claimReceipt(
        db,
        me,
        "new",
        body.idempotencyKey,
        destination
          ? JSON.stringify([destination.id, receiptText(body)])
          : receiptText(body),
        {
          conversationId: createId("conversation"),
          messageId: createId("conversation_message"),
        },
      );
      if (receipt.claimed) {
        if (widget) {
          const bodyChallenge = (
            body as { challenge?: z.output<typeof challengeInputSchema> }
          ).challenge;
          await enforceWidgetAntiSpam(db, {
            workspaceId,
            widgetConfig: cfgRow?.widgetConfig,
            kind: "conversation",
            ip: request.ip,
            sessionId: me,
            challenge: bodyChallenge ?? request.challenge,
          });
        }
        const [senderRow] = await db
          .select({
            contactEmail: principal.contactEmail,
            userEmail: customer.email,
          })
          .from(principal)
          .leftJoin(customer, eq(customer.id, principal.userId))
          .where(eq(principal.id, me))
          .limit(1);
        const senderEmail = senderRow?.userEmail ?? senderRow?.contactEmail;
        const quarantined =
          !isTrustedSender(cfgRow?.spamFilterConfig, senderEmail) &&
          looksLikeSpam(body.content);
        const [created] = await db
          .insert(conversations)
          .values({
            id: receipt.conversationId,
            visitorPrincipalId: me,
            productId: destination?.id,
            assignedTeamId: quarantined ? null : destination?.teamId,
            channel: "messenger",
            source: widget ? "widget" : "portal",
            status: quarantined ? "closed" : "open",
            ...(quarantined && {
              endReason: "spam",
              spamReason: "heuristic",
              resolvedAt: new Date(),
            }),
            subject: body.content.slice(0, 140),
          })
          .returning();
        await insertVisitorMessage(
          db,
          me,
          created!,
          receipt.messageId,
          body.content,
          metadataOf(body),
        );
        await rememberSender(db, created!.id, request.ip);
        if (!quarantined) {
          await sendAwayReply(db, created!.id);
        }
        await attachMessageFiles(
          db,
          me,
          receipt.messageId,
          body.attachmentIds,
          CUSTOMER_SOURCES,
        );
      }
      return loadSent(db, me, receipt);
    },
  });

  const send = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations/{conversationId}/messages`,
    operationId: name(
      "sendQuillsWidgetConversationMessage",
      "sendQuillsMyConversationMessage",
    ),
    summary: `Send a message in a conversation of ${who}`,
    description: `Sends the caller's message in one of their conversations and returns it with the updated conversation. The message reopens a closed or snoozed conversation, unless it ended as spam or was merged. Unless the conversation ended as spam, linked tickets in a closed status move back to an open status. For a closed conversation, the workspace's reopen policy can start a follow-up conversation instead: always under \`never_link_new\`, and under \`within_days\` (the default) once the conversation has been closed longer than the policy's window. The response then carries the new conversation. When the away reply is on and the team is away, posts it, at most once every 12 hours per conversation. Idempotent by \`idempotencyKey\`: a retry with the same key and text returns the first result with \`replayed: true\`. Records a \`message.created\` event, except on a replay. ${limited(60)} ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 60, windowSeconds: 600 },
    params: conversationParams,
    body: z.object({
      content: messageText,
      idempotencyKey,
      /** The visitor's own uploads (POST /uploads, then /files), at most 10. */
      attachmentIds,
      ...(widget && { metadata: messageMetadata }),
    }),
    response: sent,
    responseDescription: "The message and the updated conversation",
    errors: {
      404: `${ownMissing}, or an attachment isn't one of the caller's unattached uploads`,
      409: keyConflict,
    },
    event: (_input, result, raw) =>
      !result.replayed &&
      customerMessageEvents(raw, result.message.id, result.conversation.id),
    handler: async ({ db, caller, params, body }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId!;
      const conversation = await ownConversation(
        db,
        me,
        params.conversationId,
        true,
      );
      const shouldSpawnFollowUp = await needsFollowUp(db, conversation);
      const targetConversationId = shouldSpawnFollowUp
        ? createId("conversation")
        : conversation.id;
      const receipt = await claimReceipt(
        db,
        me,
        conversation.id,
        body.idempotencyKey,
        receiptText(body),
        {
          conversationId: targetConversationId,
          messageId: createId("conversation_message"),
        },
      );
      if (receipt.claimed) {
        let target = conversation;
        if (receipt.conversationId !== conversation.id) {
          const destination = conversation.productId
            ? await productById(db, conversation.productId)
            : null;
          const [created] = await db
            .insert(conversations)
            .values({
              id: receipt.conversationId,
              visitorPrincipalId: me,
              productId: conversation.productId,
              assignedTeamId: destination?.teamId,
              channel: conversation.channel,
              source: widget ? "widget" : "portal",
              status: "open",
              subject: conversation.subject
                ? `Follow-up: ${conversation.subject}`.slice(0, 140)
                : body.content.slice(0, 140),
            })
            .returning();
          target = created!;
          await db.insert(conversationMessages).values({
            conversationId: target.id,
            senderType: "system",
            isInternal: true,
            content: `Follow-up to closed conversation ${conversation.id}.`,
            metadata: {
              systemKind: "follow_up_created",
              previousConversationId: conversation.id,
            },
          });
        }
        await insertVisitorMessage(
          db,
          me,
          target,
          receipt.messageId,
          body.content,
          metadataOf(body),
        );
        // Honest resolution tracking (#302): a customer follow-up after an assumed or confirmed
        // assistant resolution marks the involvement as reopened so resolution rates stay truthful.
        await db
          .update(assistantInvolvements)
          .set({ reopenedAfterResolutionAt: new Date() })
          .where(
            and(
              eq(assistantInvolvements.conversationId, conversation.id),
              inArray(assistantInvolvements.status, [
                "resolved_confirmed",
                "resolved_assumed",
              ]),
              isNull(assistantInvolvements.reopenedAfterResolutionAt),
            ),
          );
        await sendAwayReply(db, target.id);
        await attachMessageFiles(
          db,
          me,
          receipt.messageId,
          body.attachmentIds,
          CUSTOMER_SOURCES,
        );
      }
      return loadSent(db, me, receipt);
    },
  });

  const confirmResolution = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations/{conversationId}/confirm-resolution`,
    operationId: name(
      "confirmQuillsWidgetConversationResolution",
      "confirmQuillsMyConversationResolution",
    ),
    summary: `Confirm a conversation is solved as ${who}`,
    description: `Closes one of the caller's conversations as resolved, for a customer who confirms that a solution worked, and posts a customer-visible "Customer confirmed the solution" notice. It works on any open or snoozed conversation, whether or not a solution was offered. Clears the pending solution, snooze and auto-close. Idempotent: a conversation that's already closed stays as it is, with \`changed: false\`. Records a \`conversation.status_changed\` event when it closes the conversation. Limited to 30 attempts per 10 minutes per client IP address, failed ones included (429). ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 30, windowSeconds: 600 },
    params: conversationParams,
    response: z.object({
      conversation: customerConversationSchema,
      changed: z.boolean().openapi({
        description:
          "Whether this request closed the conversation. False when it was already closed.",
        example: true,
      }),
    }),
    responseDescription: "The closed conversation",
    errors: { 404: ownMissing },
    event: ({ params }, result) =>
      result.changed && {
        type: "conversation.status_changed",
        entityType: "conversation",
        entityId: params.conversationId,
        payload: { status: "closed", confirmedByCustomer: "true" },
      },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId!;
      const conversation = await ownConversation(
        db,
        me,
        params.conversationId,
        true,
      );
      const changed = conversation.status !== "closed";
      if (changed) {
        const now = new Date();
        await db
          .update(conversations)
          .set({
            status: "closed",
            endReason: "resolved",
            resolvedAt: now,
            waitingSince: null,
            snoozedUntil: null,
            solutionOfferedAt: null,
            autoCloseAt: null,
            closeReminderSentAt: null,
            updatedAt: now,
          })
          .where(eq(conversations.id, conversation.id));
        await db.insert(conversationMessages).values({
          conversationId: conversation.id,
          senderType: "system",
          isInternal: false,
          content: "Customer confirmed the solution",
          metadata: { systemKind: "solution_confirmed" },
        });
      }
      const fresh = await ownConversation(db, me, conversation.id);
      return {
        changed,
        conversation: (await toConversations(db, me, [fresh]))[0]!,
      };
    },
  });

  const markRead = defineQuillsRoute({
    audience,
    ...writer,
    method: "put",
    path: `${base}/conversations/{conversationId}/read`,
    operationId: name(
      "markQuillsWidgetConversationRead",
      "markQuillsMyConversationRead",
    ),
    summary: `Mark a conversation of ${who} read through a message`,
    description: `Moves the caller's read watermark in one of their conversations to the time of \`throughMessageId\`, so team messages up to it stop counting as unread. The watermark only moves forward: acknowledging a message older than the watermark changes nothing (\`changed: false\`). Records no event, since read state is the customer's own. ${writeAccess}`,
    action: "update",
    params: conversationParams,
    body: z.object({
      throughMessageId: flexibleToTypeIdSchema("conversation_msg").openapi({
        description:
          "ID of the latest message the caller has seen; must be a customer-visible message of this conversation. Accepts the TypeID or its UUID.",
        example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
      }),
    }),
    response: z.object({
      unreadCount: z.number().openapi({
        description:
          "Number of team messages in this conversation still after the watermark.",
        example: 0,
      }),
      changed: z.boolean().openapi({
        description: "Whether the watermark moved.",
        example: true,
      }),
    }),
    responseDescription: "The conversation's unread count after the change",
    errors: { 404: `Conversation or message not found, or ${off}` },
    event: { none: "A read marker is the customer's own view state" },
    handler: async ({ db, caller, params, body }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId!;
      const conversation = await ownConversation(
        db,
        me,
        params.conversationId,
        true,
      );
      const through = await cursorMessage(
        db,
        conversation.id,
        body.throughMessageId,
      );
      // The stored microsecond time, not the millisecond JS Date, or the message itself stays unread.
      const at = sql`(select ${conversationMessages.createdAt} from ${conversationMessages} where ${eq(conversationMessages.id, through.id)})`;
      const changed = await db
        .update(conversations)
        .set({ visitorLastReadAt: at })
        .where(
          and(
            eq(conversations.id, conversation.id),
            sql`coalesce(${conversations.visitorLastReadAt}, '-infinity'::timestamptz) < ${at}`,
          ),
        )
        .returning({ id: conversations.id });
      const [after] = await toConversations(db, me, [
        await ownConversation(db, me, conversation.id),
      ]);
      return { unreadCount: after!.unreadCount, changed: changed.length > 0 };
    },
  });

  const unread = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/unread`,
    query: z.object({ product: productSelector }),
    operationId: name("getQuillsWidgetUnreadCount", "getQuillsMyUnreadCount"),
    summary: `Count the unread team messages of ${who}`,
    description: `Returns the number of team messages after the caller's read watermark, across all of the caller's conversations, for the launcher badge to poll. A caller without a customer profile yet gets 0. ${access}`,
    action: "read",
    response: z.object({
      unreadCount: z.number().openapi({
        description:
          "Number of unread team messages across the caller's conversations.",
        example: 2,
      }),
    }),
    responseDescription: "The unread count",
    errors: { 404: off.charAt(0).toUpperCase() + off.slice(1) },
    handler: async ({ db, caller, query }) => {
      await requireSurface(db, audience, caller, "messenger");
      const destination = query.product
        ? await productRoute(db, query.product)
        : undefined;
      return {
        unreadCount: await unreadTotal(db, caller.principalId, destination?.id),
      };
    },
  });

  const typing = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations/{conversationId}/typing`,
    operationId: name(
      "sendQuillsWidgetConversationTyping",
      "sendQuillsMyConversationTyping",
    ),
    summary: `Signal that ${who} is typing`,
    description: `Signals that the caller is typing in one of their conversations. Each conversation side keeps one marker that lapses 8 seconds after the latest signal; teammates read it with \`GET /conversations/{conversationId}/typing\`. Records no event, since the marker is ephemeral. ${limited(120)} ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    params: conversationParams,
    response: z.object({
      ok: z.literal(true).openapi({
        description: "Always `true`: the signal is stored.",
        example: true,
      }),
    }),
    responseDescription: "The signal is stored",
    errors: { 404: ownMissing },
    event: { none: "Ephemeral: the marker lapses after a few seconds" },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "messenger");
      const conversation = await ownConversation(
        db,
        caller.principalId,
        params.conversationId,
      );
      await signalTyping(db, conversation.id, "visitor");
      return { ok: true as const };
    },
  });

  const csat = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations/{conversationId}/csat`,
    operationId: name("submitQuillsWidgetCsat", "submitQuillsCsat"),
    summary: `Rate a conversation of ${who}`,
    description: `Rates one of the caller's conversations from 1 to 5, with an optional comment. The first rating and its time stay: a later call can only add a comment, once. Each change adds an internal note with the rating for the team. When the first rating is at or below the workspace's low-score threshold (default 2) and automatic follow-up is on (the default), also opens a high-priority back-office ticket linked to the conversation, except for test visitors. Records a \`conversation.csat_submitted\` event when something changed, plus a \`ticket.created\` event for a follow-up ticket; a repeat that adds nothing records none. ${limited(30)} ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 30, windowSeconds: 600 },
    params: conversationParams,
    body: z.object({
      rating: z.number().int().min(1).max(5).openapi({
        description:
          "Satisfaction rating, a whole number from 1 (worst) to 5 (best). Ignored when the conversation is already rated.",
        example: 4,
      }),
      comment: z.string().max(2000).optional().openapi({
        description:
          "Optional comment, up to 2,000 characters; surrounding whitespace is trimmed and a blank comment is ignored. Kept only when the conversation has no comment yet.",
        example: "Quick answer, thanks!",
      }),
    }),
    response: z.object({
      rating: z.number().openapi({
        description:
          "Stored rating, from 1 to 5: the first rating the conversation received, which may differ from the one sent.",
        example: 4,
      }),
      changed: z.boolean().openapi({
        description:
          "Whether this request stored a rating or a comment. False for a repeat that added nothing.",
        example: true,
      }),
    }),
    responseDescription: "The stored rating",
    errors: { 404: ownMissing },
    event: ({ params }, result, raw) => {
      if (!result.changed) return false;
      const extra = (raw ?? {}) as {
        isLow?: boolean;
        followUpTicketId?: string | null;
      };
      const csatEvent = {
        type: "conversation.csat_submitted" as const,
        entityType: "conversation" as const,
        entityId: params.conversationId,
        payload: {
          rating: String(result.rating),
          isLow: String(extra.isLow ?? false),
          ...(extra.followUpTicketId
            ? { followUpTicketId: extra.followUpTicketId }
            : {}),
        },
      };
      const events: Array<{
        type: "conversation.csat_submitted" | "csat.low" | "ticket.created";
        entityType: "conversation" | "ticket";
        entityId: string;
        payload: Record<string, string>;
      }> = [csatEvent];
      if (extra.isLow) {
        events.push({
          type: "csat.low",
          entityType: "conversation",
          entityId: params.conversationId,
          payload: {
            rating: String(result.rating),
            ...(extra.followUpTicketId
              ? { followUpTicketId: extra.followUpTicketId }
              : {}),
          },
        });
      }
      if (extra.followUpTicketId) {
        events.push({
          type: "ticket.created",
          entityType: "ticket",
          entityId: extra.followUpTicketId,
          payload: {
            source: "low_csat",
            conversationId: params.conversationId,
          },
        });
      }
      return events.length === 1 ? csatEvent : events;
    },
    handler: async ({ db, caller, params, body }) => {
      await requireSurface(db, audience, caller, "messenger");
      const conversation = await ownConversation(
        db,
        caller.principalId,
        params.conversationId,
        true,
      );
      return recordCsat(db, conversation, body.rating, body.comment);
    },
  });

  // Gap G-31: the visitor posted the customer agent's proposed request with the feedback route,
  // and marks the card with that post. Each card is confirmed once, only with the visitor's post.
  const confirmCard = defineQuillsRoute({
    audience,
    ...writer,
    method: "put",
    path: `${base}/conversations/{conversationId}/messages/{messageId}/feedback-card`,
    operationId: name(
      "confirmQuillsWidgetFeedbackCard",
      "confirmQuillsFeedbackCard",
    ),
    summary: `Confirm the feedback request that the assistant proposed to ${who}`,
    description: `Marks the feedback request that the AI assistant proposed in a message as confirmed, with the post the caller made from it, and returns the updated message. The caller creates the post first, then confirms the card with its ID. Each card is confirmed once: a confirmed card answers 409. Records a \`message.updated\` event. ${limited(30)} ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 30, windowSeconds: 600 },
    params: conversationParams.extend({
      messageId: flexibleToTypeIdSchema("conversation_msg").openapi({
        description:
          "ID of the message that carries the feedback card. Accepts the TypeID or its UUID.",
        example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
      }),
    }),
    body: z.object({
      postId: flexibleToTypeIdSchema("post").openapi({
        description:
          "ID of the caller's own feedback post made from the card. Accepts the TypeID or its UUID.",
        example: "post_01m8rzbs0tfk1asn14jynra3xh",
      }),
    }),
    response: z.object({ message: customerMessageSchema }),
    responseDescription: "The message with its confirmed card",
    errors: {
      404: `Conversation, message with a feedback card, or the caller's post not found, or ${off}`,
      409: "The card is confirmed already",
    },
    event: ({ params }) => ({
      type: "message.updated",
      entityType: "conversation_message",
      entityId: params.messageId,
      payload: { conversationId: params.conversationId },
    }),
    handler: async ({ db, caller, params, body }) => {
      await requireSurface(db, audience, caller, "messenger");
      const me = caller.principalId!;
      const conversation = await ownConversation(db, me, params.conversationId);
      const [row] = await db
        .select({ metadata: conversationMessages.metadata })
        .from(conversationMessages)
        .where(
          and(
            eq(conversationMessages.id, params.messageId),
            eq(conversationMessages.conversationId, conversation.id),
            eq(conversationMessages.isInternal, false),
            isNull(conversationMessages.deletedAt),
          ),
        )
        .for("update");
      const card = row?.metadata?.feedbackCard;
      if (!card) throw notFound("Feedback card");
      if (card.status === "confirmed")
        throw new HTTPException(409, {
          message: "The card is confirmed already",
        });
      const [post] = await db
        .select({ id: posts.id })
        .from(posts)
        .where(and(eq(posts.id, body.postId), eq(posts.principalId, me)));
      if (!post) throw notFound("Post");
      await db
        .update(conversationMessages)
        .set({
          metadata: {
            ...row!.metadata,
            feedbackCard: { ...card, status: "confirmed", postId: post.id },
          },
        })
        .where(eq(conversationMessages.id, params.messageId));
      const [updated] = await selectCustomerMessages(
        db,
        me,
        eq(conversationMessages.id, params.messageId),
      );
      return { message: toMessages([updated!])[0]! };
    },
  });

  const resolutionFeedback = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/conversations/{conversationId}/resolution-feedback`,
    operationId: name(
      "submitQuillsWidgetResolutionFeedback",
      "submitQuillsResolutionFeedback",
    ),
    summary: `Confirm whether the assistant resolved a conversation of ${who}`,
    description: `Rate the latest AI answer with a message ID and rating, or record whether the AI assistant resolved one of the caller's conversations, on the conversation's latest assistant involvement. \`resolved: true\` marks it \`resolved_confirmed\`. \`resolved: false\` marks it \`handed_off\`, counts it as reopened after a resolution, and puts the conversation back in the team's queue as open and waiting, unless it ended as spam. Records an \`assistant.resolution_feedback_recorded\` event. ${limited(30)} ${writeAccess}`,
    action: "update",
    rateLimit: { limit: 30, windowSeconds: 600 },
    params: conversationParams,
    body: z
      .object({
        messageId: flexibleToTypeIdSchema("conversation_msg")
          .optional()
          .openapi({
            description: "Target the latest answer. Required for ratings.",
            example: "conversation_msg_01m8rxv9wze05sk3mrfwrkfn67",
          }),
        rating: z
          .union([z.literal(1), z.literal(5)])
          .optional()
          .openapi({
            description:
              "Thumbs down (1) or thumbs up (5). Leaves resolution unchanged when sent alone.",
            example: 5,
          }),
        resolved: z.boolean().optional().openapi({
          description:
            "Whether the assistant's answer solved the caller's problem. False asks for a teammate.",
          example: true,
        }),
      })
      .refine(
        (body) =>
          (body.resolved !== undefined || body.rating !== undefined) &&
          (body.rating === undefined || !!body.messageId),
      ),
    response: z.object({
      involvementId: z.string().openapi({
        description: "ID of the assistant involvement that was updated.",
        example: "assistant_involvement_01m8rzbs0tfk1asn1evm1ywsf8",
      }),
      status: z
        .enum([
          "active",
          "handed_off",
          "resolved_confirmed",
          "resolved_assumed",
          "abandoned",
        ])
        .openapi({
          description:
            "Status of the involvement after the change: `resolved_confirmed` when the caller confirmed, `handed_off` when they didn't. A rating alone preserves the current status.",
          example: "resolved_confirmed",
        }),
    }),
    responseDescription: "Updated assistant involvement status",
    errors: {
      409: "The conversation is no longer waiting for feedback on this answer",
      404: `Conversation not found or not the caller's, the assistant hasn't been involved in it, or ${off}`,
    },
    event: ({ params }, result, raw) => {
      const { replyId } = raw as { replyId?: string };
      const changes: QuillsChange[] = [
        {
          type: "assistant.resolution_feedback_recorded",
          entityType: "assistant_involvement",
          entityId: result.involvementId,
          payload: {
            status: result.status,
            conversationId: params.conversationId,
          },
        },
      ];
      if (replyId)
        changes.push(assistantReplyEvent(params.conversationId, replyId), {
          type: "conversation.handed_off",
          entityType: "conversation",
          entityId: params.conversationId,
          payload: { reason: "explicit_request" },
        });
      return changes;
    },
    handler: async ({ db, caller, params, body }) => {
      await requireSurface(db, audience, caller, "messenger");
      const conversation = await ownConversation(
        db,
        caller.principalId,
        params.conversationId,
        true,
      );
      return recordAssistantFeedback(db, conversation, body);
    },
  });

  return apiRouter()
    .openapi(...list)
    .openapi(...unread)
    .openapi(...start)
    .openapi(...get)
    .openapi(...listMessages)
    .openapi(...file)
    .openapi(...send)
    .openapi(...confirmResolution)
    .openapi(...markRead)
    .openapi(...typing)
    .openapi(...csat)
    .openapi(...confirmCard)
    .openapi(...resolutionFeedback);
}
