// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
// The customer side of support, shared by audience: "portal" and audience: "widget" routes.
// A customer reads only conversations whose visitor is the caller's own principal. Internal notes,
// team-only notices, deleted rows, assignees, tags and teammate principal IDs never reach a customer.
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";
import { typeIdSchema } from "@kaneo/ids/zod";
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import {
  principal,
  settings,
  user,
} from "../../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { httpUrl } from "../../portal/feedback/viewer";
import { kvStore } from "../../../database/quills/schema/kv";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../../database/quills/schema/tickets";
import { hashToken, type QuillsCaller } from "../../framework/audience";
import type { Database } from "../../framework/define-route";
import { requirePortalAccess } from "../../portal/gate";
import { parseJson, record } from "../../settings/area";
import { readConfig } from "../../settings/widget";
import {
  conflict,
  notFound,
  preview,
  type ConversationId,
  type PrincipalId,
} from "../conversation-model";
import { assistantInvolvements as involvement } from "../../../database/quills/schema/assistant";
import { embedsOf, type MessageId } from "../message-model";
import { reopenLinkedTicketsForConversation } from "../../integrations/work-item-graph";
import { projectCustomerStatus } from "../office-hours-calc";
import { readCsatSettings } from "../support-settings";
import { getWaitTimeEstimate } from "../wait-estimate";

export {
  conflict,
  conversationParams,
  messageText,
  notFound,
  preview,
  type ConversationId,
  type PrincipalId,
} from "../conversation-model";
export type { MessageId } from "../message-model";
export type Customer = "portal" | "widget";

/**
 * 404 unless the support surface is on for this audience. Widget: the widget's own tab switch
 * (the session already proved the widget is on). Portal: the portal switch, its private gate
 * (403) and the portal's support switch (settings/portal.ts, on by default).
 */
export async function requireSurface(
  db: Database,
  audience: Customer,
  caller: QuillsCaller,
  surface: "messenger" | "tickets",
) {
  const [row] = await db.select().from(settings).limit(1);
  if (audience === "portal") {
    await requirePortalAccess(db, caller);
    if (record(parseJson(row?.portalConfig ?? null).support).enabled === false)
      throw notFound("Support");
    return;
  }
  const config = row && readConfig(row);
  if (!config?.enabled || !config.tabs[surface])
    throw notFound(surface === "messenger" ? "Messenger" : "Tickets");
}

/** Messages a customer may read: not internal, actually sent (not scheduled/recalled), not deleted, not a retired Home transcript. */
export const customerVisible: SQL = and(
  eq(conversationMessages.isInternal, false),
  eq(conversationMessages.sendStatus, "sent"),
  isNull(conversationMessages.deletedAt),
  isNull(conversationMessages.workspaceThreadKey),
)!;

/** The RFC 0002 key: a client-made opaque value, reused only for a retry of the same text. */
export const idempotencyKey = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/, "Letters, digits, _ and - only")
  .openapi({
    description:
      "Client-generated key that makes the request safe to retry: 8 to 128 letters, digits, `_` or `-`. Use a new key for each new message. A retry with the same key, text and attachments returns the first result with `replayed: true` and writes nothing. The key is scoped to the caller and, for a reply, to the conversation. Reusing it with other text or attachments fails with 409, and so does a key whose 7-day receipt has expired.",
    example: "msg-7f3c9a2e41b8",
  });

export const customerMessageSchema = z
  .object({
    id: z.string().openapi({
      description: "Message ID.",
      example: "conversation_msg_01m8rzbs0tfk1asn07n6kkzr8g",
    }),
    conversationId: z.string().openapi({
      description: "ID of the conversation the message belongs to.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    /** True for the caller's own messages. */
    fromVisitor: z.boolean().openapi({
      description: "Whether the caller wrote the message.",
      example: false,
    }),
    senderType: z.enum(conversationMessages.senderType.enumValues).openapi({
      description:
        "Who wrote the message. `visitor`: the customer; `agent`: a teammate or the AI assistant; `system`: an automatic notice, such as an away reply or a confirmed solution.",
      example: "agent",
    }),
    /** A teammate's display name and avatar; never a principal ID or an email. Null for notices. */
    author: z
      .object({
        name: z.string().nullable().openapi({
          description:
            "Display name of the author. Null when none is known, for example for an AI assistant reply.",
          example: "Dana Whitfield",
        }),
        avatarUrl: z.string().nullable().openapi({
          description:
            "URL of the author's avatar image. Null when there's none.",
          example: "https://cdn.example.com/avatars/dana.png",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Name and avatar of the message's author. Null for `system` notices. Never carries a principal ID or an email address.",
      }),
    content: z.string().openapi({
      description:
        "Message text, as plain text. Empty for a message that only shares a record (see `embeds`). AI assistant replies can carry `[n]` markers that point into `citations`.",
      example:
        "I've reset the password on the account. Please try signing in again.",
    }),
    /** Records a teammate shared into the thread, for example a post (the text may be empty). */
    embeds: z
      .array(
        z.object({
          kind: z.string().openapi({
            description: "Kind of the shared record, such as `post`.",
            example: "post",
          }),
          id: z.string().openapi({
            description: "ID of the shared record.",
            example: "post_01m8rzbs0tfk1asn14jynra3xh",
          }),
        }),
      )
      .openapi({
        description:
          "Records a teammate shared into the thread, such as a feedback post. Empty for most messages.",
      }),
    attachments: z
      .array(
        z.object({
          /** Downloads through the conversation file route; null for refs older than the file pipeline. */
          fileId: z.string().nullable().openapi({
            description:
              "ID of the file, for the conversation file route. Null for older attachments and inline images that have no file record; those can't be downloaded through the API.",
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
        }),
      )
      .openapi({
        description:
          "Files attached to the message, in the order they were attached. Only name, type and size; download a file through the conversation file route.",
      }),
    createdAt: responseTimestamp.openapi({
      description:
        "Time the message was written, in ISO 8601 UTC. It's the start of the writer's transaction, so a message can commit shortly after one with a later time.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    editedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the message was last edited, in ISO 8601 UTC. Null when it hasn't been edited.",
      example: null,
    }),
    /** The customer agent wrote it (gap G-31). */
    fromAssistant: z.boolean().openapi({
      description: "Whether the AI assistant wrote the message.",
      example: false,
    }),
    assistantHandoff: z.boolean().openapi({
      description:
        "Whether this is a handoff confirmation rather than a rateable answer.",
      example: false,
    }),
    assistantRating: z.number().nullable().openapi({
      description:
        "Thumbs down (1), thumbs up (5), or null for an unrated reply.",
      example: 5,
    }),
    assistantResolved: z.boolean().openapi({
      description: "Whether the visitor marked this answer helpful.",
      example: false,
    }),
    /** A feedback request the customer agent proposed; the visitor confirms it once. */
    feedbackCard: z
      .object({
        title: z.string().openapi({
          description: "Proposed title of the feedback post.",
          example: "Export boards to CSV",
        }),
        body: z.string().openapi({
          description: "Proposed text of the feedback post.",
          example:
            "I'd like to export a board with all its posts to a CSV file.",
        }),
        status: z.enum(["proposed", "confirmed"]).openapi({
          description:
            "State of the card. `proposed`: not posted yet; `confirmed`: the visitor posted it.",
          example: "proposed",
        }),
        postId: z.string().nullable().openapi({
          description:
            "ID of the visitor's post made from the card. Null until the card is confirmed.",
          example: null,
        }),
      })
      .nullable()
      .openapi({
        description:
          "Feedback request that the AI assistant proposed in this message, for the visitor to post once. Null for other messages.",
      }),
    /** Verified sources cited by the customer AI agent; empty for human messages. */
    citations: z
      .array(
        z.object({
          title: z.string().openapi({
            description: "Title of the cited source.",
            example: "Reset your password",
          }),
          url: z.string().openapi({
            description: "URL of the cited source.",
            example: "https://help.example.com/articles/reset-your-password",
          }),
          sourceType: z.string().openapi({
            description:
              "Kind of source: `article`, `post`, `snippet`, `summary`, `ticket`, `changelog`, `document` or `webpage`.",
            example: "article",
          }),
        }),
      )
      .openapi({
        description:
          "Verified sources the AI assistant cited, in the order the `[n]` markers in `content` refer to. Empty for messages written by people.",
      }),
  })
  .openapi({
    description:
      "A conversation message as the customer sees it. Internal notes, team-only notices, deleted, scheduled and recalled messages never appear.",
  });

export const customerConversationSchema = z
  .object({
    id: z.string().openapi({
      description: "Conversation ID.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    status: z.enum(conversations.status.enumValues).openapi({
      description:
        "Status of the conversation. `open`: active; `snoozed`: a teammate set it aside until later; `closed`: ended.",
      example: "open",
    }),
    assistantPending: z.boolean().optional().openapi({
      description:
        "Whether the AI assistant has a reply queued or in progress for this conversation.",
      example: false,
    }),
    handedOff: z.boolean().optional().openapi({
      description: "A teammate has taken over this conversation.",
      example: false,
    }),
    customerStatus: z
      .enum(["received", "in_progress", "awaiting_requester", "resolved"])
      .optional()
      .openapi({
        description:
          "Progress as shown to the customer. `received`: no teammate has answered or taken it yet; `in_progress`: a teammate answered or was assigned; `awaiting_requester`: a teammate offered a solution that waits for the customer's confirmation; `resolved`: the conversation is closed.",
        example: "in_progress",
      }),
    /** A closed conversation is read-only in the source; a new message still reopens it here. */
    isReadOnly: z.boolean().openapi({
      description:
        "Whether the conversation is closed. The customer can still send a message: it reopens the conversation or, under the workspace's reopen policy, starts a follow-up conversation.",
      example: false,
    }),
    subject: z.string().nullable().openapi({
      description:
        "Subject of the conversation. For one the customer started, the first 140 characters of the first message. Null when it has none.",
      example: "I can't sign in after resetting my password",
    }),
    preview: z.string().nullable().openapi({
      description:
        "Preview of the latest message, up to 140 characters. Null when there's none.",
      example:
        "I've reset the password on the account. Please try signing in again.",
    }),
    lastMessageAt: responseTimestamp.openapi({
      description: "Time of the latest message, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the conversation was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:02:11.000Z",
    }),
    updatedAt: nullableResponseTimestamp.optional().openapi({
      description:
        "Time the conversation last changed, in ISO 8601 UTC. Null when it hasn't changed since it was created.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    solutionOfferedAt: nullableResponseTimestamp.optional().openapi({
      description:
        "Time a teammate offered a solution that waits for the customer's confirmation, in ISO 8601 UTC. Null when no solution is pending.",
      example: null,
    }),
    unreadCount: z.number().openapi({
      description: "Number of team messages after the caller's read watermark.",
      example: 1,
    }),
    csatRating: z.number().nullable().openapi({
      description:
        "Customer's satisfaction rating, from 1 (worst) to 5 (best). Null until rated.",
      example: null,
    }),
    csatSubmittedAt: nullableResponseTimestamp.openapi({
      description:
        "Time of the first rating, in ISO 8601 UTC. Null until rated.",
      example: null,
    }),
  })
  .openapi({
    description:
      "A conversation as the customer sees it. Assignees, tags and internal fields never appear.",
  });

/** The caller's own conversation, or 404. A foreign, private, or another customer's ID looks missing. */
export async function ownConversation(
  db: Database,
  me: PrincipalId | null,
  id: ConversationId,
  lock = false,
) {
  if (!me) throw notFound("Conversation");
  const query = db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, id),
        eq(conversations.visitorPrincipalId, me),
        eq(conversations.visibility, "shared"),
      ),
    )
    .limit(1);
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw notFound("Conversation");
  return row;
}
type ConversationRow = Awaited<ReturnType<typeof ownConversation>>;

/** Team messages after the caller's read watermark, per conversation; `ids` limits the conversations. */
async function unreadByConversation(
  db: Database,
  me: PrincipalId,
  ids?: ConversationId[],
  productId?: NonNullable<ConversationRow["productId"]>,
) {
  const rows = await db
    .select({ id: conversationMessages.conversationId, n: count() })
    .from(conversationMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMessages.conversationId),
    )
    .where(
      and(
        eq(conversations.visitorPrincipalId, me),
        eq(conversations.visibility, "shared"),
        productId ? eq(conversations.productId, productId) : undefined,
        ids ? inArray(conversations.id, ids) : undefined,
        eq(conversationMessages.senderType, "agent"),
        customerVisible,
        sql`${conversationMessages.createdAt} > coalesce(${conversations.visitorLastReadAt}, '-infinity'::timestamptz)`,
      ),
    )
    .groupBy(conversationMessages.conversationId);
  return new Map(rows.map((row) => [row.id!, row.n]));
}

export async function unreadTotal(
  db: Database,
  me: PrincipalId | null,
  productId?: NonNullable<ConversationRow["productId"]>,
) {
  if (!me) return 0;
  let total = 0;
  for (const n of (
    await unreadByConversation(db, me, undefined, productId)
  ).values())
    total += n;
  return total;
}

export async function toConversations(
  db: Database,
  me: PrincipalId,
  rows: ConversationRow[],
) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const unread = await unreadByConversation(db, me, ids);
  const states = await db
    .selectDistinctOn([involvement.conversationId], {
      id: involvement.conversationId,
      status: involvement.status,
      pending: sql<boolean>`${involvement.status} = 'active' and ${involvement.pendingMessageId} is not null`,
    })
    .from(involvement)
    .innerJoin(conversations, eq(conversations.id, involvement.conversationId))
    .where(
      and(
        inArray(conversations.id, ids),
        eq(conversations.visitorPrincipalId, me),
        eq(conversations.visibility, "shared"),
      ),
    )
    .orderBy(
      involvement.conversationId,
      desc(involvement.createdAt),
      desc(involvement.id),
    );
  const assistant = new Map(states.map((state) => [state.id, state]));
  return rows.map((row) => ({
    id: row.id,
    handedOff: assistant.get(row.id)?.status === "handed_off",
    assistantPending: assistant.get(row.id)?.pending ?? false,
    status: row.status,
    customerStatus: projectCustomerStatus(row),
    isReadOnly: row.status === "closed",
    subject: row.subject,
    preview: row.lastMessagePreview,
    lastMessageAt: row.lastMessageAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    solutionOfferedAt: row.solutionOfferedAt,
    unreadCount: unread.get(row.id) ?? 0,
    csatRating: row.csatRating,
    csatSubmittedAt: row.csatSubmittedAt,
  }));
}

/** Customer-visible messages joined to their author. The caller adds order and limit. */
export const selectCustomerMessages = (
  db: Database,
  me: PrincipalId,
  where: SQL | undefined,
) =>
  db
    .select({
      id: conversationMessages.id,
      conversationId: conversationMessages.conversationId,
      senderType: conversationMessages.senderType,
      fromVisitor: sql<boolean>`(${conversationMessages.principalId} is not distinct from ${sql.param(me, conversationMessages.principalId)} and ${conversationMessages.senderType} = 'visitor')`,
      authorName: sql<
        string | null
      >`coalesce(${user.name}, ${principal.displayName})`,
      authorAvatarUrl: principal.avatarUrl,
      content: conversationMessages.content,
      contentJson: conversationMessages.contentJson,
      attachments: conversationMessages.attachments,
      citations: conversationMessages.citations,
      createdAt: conversationMessages.createdAt,
      editedAt: conversationMessages.editedAt,
      // Read for the assistant marker and the feedback card only; the rest never leaves.
      metadata: conversationMessages.metadata,
    })
    .from(conversationMessages)
    .leftJoin(principal, eq(principal.id, conversationMessages.principalId))
    .leftJoin(user, eq(user.id, principal.userId))
    .where(and(customerVisible, where))
    .$dynamic();

type MessageRow = Awaited<
  ReturnType<ReturnType<typeof selectCustomerMessages>["execute"]>
>[number];

export const toMessages = (rows: MessageRow[]) =>
  rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId!,
    fromVisitor: row.fromVisitor,
    senderType: row.senderType,
    author:
      row.senderType === "system"
        ? null
        : { name: row.authorName, avatarUrl: httpUrl(row.authorAvatarUrl) },
    content: row.content,
    embeds: embedsOf(row.contentJson),
    attachments: (row.attachments ?? []).map((file) => ({
      fileId: file.fileId ?? null,
      name: file.name,
      contentType: file.contentType,
      size: file.size,
    })),
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    fromAssistant: row.metadata?.assistantReply === true,
    assistantHandoff: row.metadata?.assistantHandoff === true,
    assistantRating: row.metadata?.assistantRating ?? null,
    assistantResolved: row.metadata?.assistantResolved === true,
    feedbackCard: row.metadata?.feedbackCard
      ? {
          title: row.metadata.feedbackCard.title,
          body: row.metadata.feedbackCard.body,
          status: row.metadata.feedbackCard.status,
          postId: row.metadata.feedbackCard.postId ?? null,
        }
      : null,
    citations: (row.citations ?? []).map((cite) => ({
      title: cite.title,
      url: cite.url,
      sourceType: cite.type,
    })),
  }));

/** A customer-visible message of this conversation (deleted included, for cursors), or 404. */
export async function cursorMessage(
  db: Database,
  conversationId: ConversationId,
  id: MessageId,
) {
  const [row] = await db
    .select({
      id: conversationMessages.id,
      createdAt: conversationMessages.createdAt,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.id, id),
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.isInternal, false),
        eq(conversationMessages.sendStatus, "sent"),
      ),
    )
    .limit(1);
  if (!row) throw notFound("Message");
  return row;
}

const RECEIPT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const receiptValue = z.object({
  hash: z.string(),
  conversationId: typeIdSchema("conversation"),
  messageId: typeIdSchema("conversation_msg"),
});

/**
 * Claims an idempotency receipt (RFC 0002) in the request transaction, so it rolls back with the
 * write. `{ claimed: true }`: write the message with the given IDs. Otherwise the stored result of
 * the first request with this key; a different text or an expired key is 409. A concurrent
 * duplicate waits on the primary key until the first request commits or rolls back.
 */
export async function claimReceipt(
  db: Database,
  me: PrincipalId,
  scope: string,
  key: string,
  content: string,
  ids: { conversationId: ConversationId; messageId: MessageId },
) {
  const hash = hashToken(content);
  const name = `support:receipt:${me}:${scope}:${key}`;
  const [claimed] = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: name,
      value: { hash, ...ids },
      expiresAt: new Date(Date.now() + RECEIPT_TTL_MS),
      principalId: me,
    })
    .onConflictDoNothing()
    .returning({ key: kvStore.key });
  if (claimed) return { claimed: true as const, ...ids };
  const [stored] = await db
    .select({ value: kvStore.value, expiresAt: kvStore.expiresAt })
    .from(kvStore)
    .where(and(eq(kvStore.workspaceKey, "_"), eq(kvStore.key, name)))
    .limit(1);
  const value = receiptValue.safeParse(stored?.value);
  // ponytail: a receipt the kv sweeper already removed is a new write; keep tombstones if that matters.
  if (!stored || !value.success || stored.expiresAt <= new Date())
    throw conflict("This idempotency key has expired; send with a new key");
  if (value.data.hash !== hash)
    throw conflict("This idempotency key was used for a different message");
  return {
    claimed: false as const,
    conversationId: value.data.conversationId,
    messageId: value.data.messageId,
  };
}

/** Writes the visitor's message and moves the conversation to the visitor's side. */
export async function insertVisitorMessage(
  db: Database,
  me: PrincipalId,
  conversation: ConversationRow,
  messageId: MessageId,
  content: string,
  widgetMetadata?: Record<string, string>,
) {
  await db.insert(conversationMessages).values({
    id: messageId,
    conversationId: conversation.id,
    principalId: me,
    senderType: "visitor",
    content,
    ...(widgetMetadata &&
      Object.keys(widgetMetadata).length && { metadata: { widgetMetadata } }),
  });
  // The stored microsecond time: a millisecond JS Date would sort before the message itself.
  const at = sql`(select ${conversationMessages.createdAt} from ${conversationMessages} where ${eq(conversationMessages.id, messageId)})`;
  // A reply reopens a closed or snoozed conversation, except one ended as spam or merged.
  const reopen =
    conversation.status !== "open" &&
    conversation.endReason !== "spam" &&
    conversation.endReason !== "merged";
  const wasClosed = conversation.status === "closed";
  let promisedReplyAt: Date | null = null;
  if (!conversation.waitingSince) {
    const wait = await getWaitTimeEstimate(db);
    if (wait && wait.medianMinutes > 0) {
      // Promise a realistic upper bound (2x rolling median, clamped to 60m–48h) so breach updates fire meaningfully (#333).
      const budgetMinutes = Math.min(
        48 * 60,
        Math.max(60, Math.ceil(wait.medianMinutes * 2)),
      );
      promisedReplyAt = new Date(Date.now() + budgetMinutes * 60_000);
    }
  }
  await db
    .update(conversations)
    .set({
      lastMessageAt: at,
      lastMessagePreview: preview(content),
      visitorLastReadAt: at,
      waitingSince: sql`coalesce(${conversations.waitingSince}, ${at})`,
      ...(promisedReplyAt ? { promisedReplyAt, breachUpdateSentAt: null } : {}),
      // A customer message brings an archived conversation back to the inbox and clears pending solution close.
      archivedAt: null,
      solutionOfferedAt: null,
      autoCloseAt: null,
      closeReminderSentAt: null,
      updatedAt: at,
      ...(reopen && {
        status: "open" as const,
        snoozedUntil: null,
        resolvedAt: null,
        endReason: null,
        endNote: null,
        spamReason: null,
        ...(wasClosed && {
          reopenedCount: sql`${conversations.reopenedCount} + 1`,
        }),
      }),
    })
    .where(eq(conversations.id, conversation.id));
  // #298: A customer reply on a non-spam conversation also reopens any solved/closed linked ticket.
  if (conversation.endReason !== "spam") {
    await reopenLinkedTicketsForConversation(db, conversation.id, me);
  }
}

/**
 * Records a rating as the source does: the first score and its time stay, a later call may add the
 * comment. `changed` is false for a repeat that adds nothing.
 */
export async function recordCsat(
  db: Database,
  conversation: ConversationRow,
  rating: number,
  comment: string | undefined,
) {
  const text = comment?.trim() ? comment.trim().slice(0, 2000) : undefined;
  const firstRating = conversation.csatRating === null;
  const firstComment = text !== undefined && conversation.csatComment === null;
  const effectiveRating = conversation.csatRating ?? rating;
  let followUpTicketId: string | null = null;
  let isLow = false;

  if (firstRating || firstComment) {
    const now = new Date();
    await db
      .update(conversations)
      .set({
        csatRating: effectiveRating,
        ...(firstRating && {
          csatAgentPrincipalId: conversation.assignedAgentPrincipalId,
          csatTeamId: conversation.assignedTeamId,
        }),
        csatSubmittedAt: conversation.csatSubmittedAt ?? now,
        ...(firstComment && { csatComment: text }),
        updatedAt: now,
      })
      .where(eq(conversations.id, conversation.id));

    const summary = text
      ? `Customer rated this conversation ${effectiveRating}/5: "${text}"`
      : `Customer rated this conversation ${effectiveRating}/5.`;
    await db.insert(conversationMessages).values({
      conversationId: conversation.id,
      senderType: "system",
      isInternal: true,
      content: summary,
      metadata: {
        systemKind: "csat_submitted",
        rating: effectiveRating,
        ...(text ? { comment: text } : {}),
      },
    });

    if (firstRating) {
      const csatSettings = await readCsatSettings(db);
      isLow = effectiveRating <= csatSettings.lowScoreThreshold;
      if (isLow && csatSettings.autoCreateFollowUpOnLow) {
        // Never spawn real back-office tickets for test/sandbox visitors.
        const [visitor] = await db
          .select({ testOwnerPrincipalId: principal.testOwnerPrincipalId })
          .from(principal)
          .where(eq(principal.id, conversation.visitorPrincipalId))
          .limit(1);
        if (!visitor?.testOwnerPrincipalId) {
          const [defaultStatus] = await db
            .select({ id: ticketStatuses.id })
            .from(ticketStatuses)
            .where(
              and(
                eq(ticketStatuses.category, "open"),
                isNull(ticketStatuses.deletedAt),
              ),
            )
            .orderBy(
              desc(ticketStatuses.isDefault),
              asc(ticketStatuses.position),
            )
            .limit(1);
          if (defaultStatus) {
            const [ticket] = await db
              .insert(tickets)
              .values({
                type: "back_office",
                title:
                  `Follow up on low CSAT (${effectiveRating}/5): ${conversation.subject ?? "Conversation"}`.slice(
                    0,
                    255,
                  ),
                statusId: defaultStatus.id,
                priority: "high",
                requesterPrincipalId: conversation.visitorPrincipalId,
                assigneePrincipalId: conversation.assignedAgentPrincipalId,
                assigneeTeamId: conversation.assignedTeamId,
              })
              .returning({ id: tickets.id });
            if (ticket) {
              followUpTicketId = ticket.id;
              await db
                .insert(ticketConversations)
                .values({
                  ticketId: ticket.id,
                  conversationId: conversation.id,
                  ticketType: "back_office",
                })
                .onConflictDoNothing();
            }
          }
        }
      }
    }
  }
  return {
    changed: firstRating || firstComment,
    rating: effectiveRating,
    isLow,
    followUpTicketId,
  };
}

/** One kv row per conversation side: a newer signal replaces the older one. */
export const typingKey = (
  conversationId: ConversationId,
  side: "visitor" | "agent",
) => `support:typing:${conversationId}:${side}`;
const TYPING_TTL_SECONDS = 8;

export async function signalTyping(
  db: Database,
  conversationId: ConversationId,
  side: "visitor" | "agent",
) {
  await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: typingKey(conversationId, side),
      value: {},
      expiresAt: sql`now() + make_interval(secs => ${TYPING_TTL_SECONDS})`,
    })
    .onConflictDoUpdate({
      target: [kvStore.workspaceId, kvStore.workspaceKey, kvStore.key],
      set: {
        expiresAt: sql`now() + make_interval(secs => ${TYPING_TTL_SECONDS})`,
      },
    });
}

export async function isTyping(
  db: Database,
  conversationId: ConversationId,
  side: "visitor" | "agent",
) {
  const [row] = await db
    .select({ key: kvStore.key })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, typingKey(conversationId, side)),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  return Boolean(row);
}
