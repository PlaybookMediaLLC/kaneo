// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  and,
  count,
  eq,
  inArray,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  conversationMessageFlags,
  conversationMessageReactions,
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import type { Database, QuillsActor } from "../framework/define-route";
import { conflict, notFound } from "./conversation-model";
import { assertCurrentActorCanViewConversation } from "./visibility";
import {
  loadMessageEmailMedia,
  projectEmailMessageFields,
} from "./message-email-media";

// Message shapes for teammates. Reactions, flags and internal notes are team-only:
// a later customer route must not reuse this projection.

export type MessageId = TypeId<"conversation_msg">;
export const reactionEmojis = ["👍", "❤️", "🎉", "😄", "🤔", "👀"] as const;
const emailAuthResults = ["pass", "fail", "none"] as const;

const reactions = z.array(
  z.object({ emoji: z.string(), count: z.number(), reacted: z.boolean() }),
);
export const messageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  senderType: z.enum(conversationMessages.senderType.enumValues),
  /** Team-only: an internal note or a team-only notice. */
  isInternal: z.boolean(),
  authorPrincipalId: z.string().nullable(),
  authorName: z.string().nullable(),
  content: z.string(),
  systemKind: z.string().nullable(),
  /** The teammate who resolved or reopened, on those notices; null otherwise and on older rows. */
  systemActorPrincipalId: z.string().nullable(),
  /** The receiving server's SPF, DKIM and DMARC results of an inbound email; null otherwise. */
  emailAuth: z
    .object({
      spf: z.enum(emailAuthResults),
      dkim: z.enum(emailAuthResults),
      dmarc: z.enum(emailAuthResults),
    })
    .nullable(),
  /** Email headers & rendered body fields for connected-mailbox messages (#301). */
  emailTo: z.array(z.string()).nullable().optional(),
  emailCc: z.array(z.string()).nullable().optional(),
  emailBcc: z.array(z.string()).nullable().optional(),
  htmlBody: z.string().nullable().optional(),
  quotedText: z.string().nullable().optional(),
  quotedHtml: z.string().nullable().optional(),
  unverifiedSender: z.boolean().optional(),
  hasRawEml: z.boolean().optional(),
  channelDelivery: z
    .object({
      channel: z.string(),
      status: z.enum(["pending", "sent", "failed"]),
      errorCode: z.string().nullable(),
      error: z.string().nullable(),
      sentAt: z.string().nullable(),
      failedAt: z.string().nullable(),
    })
    .nullable()
    .optional(),
  /** Host-page context that the widget sent with a visitor's message, such as pageUrl and browser. */
  widgetMetadata: z.record(z.string(), z.string()).nullable(),
  embeds: z.array(z.object({ kind: z.string(), id: z.string() })),
  attachments: z.array(
    z.object({
      fileId: z.string().nullable(),
      name: z.string(),
      contentType: z.string(),
      size: z.number(),
    }),
  ),
  reactions,
  flaggedAt: nullableResponseTimestamp,
  sendStatus: z.enum(["sent", "scheduled", "recalled"]),
  scheduledSendAt: nullableResponseTimestamp,
  createdAt: responseTimestamp,
  editedAt: nullableResponseTimestamp,
  redactedAt: nullableResponseTimestamp,
  redactedByPrincipalId: z.string().nullable(),
  redactedByName: z.string().nullable(),
  redactionReason: z.string().nullable(),
});
export const reactionsSchema = reactions;

/** Messages joined to their author. The caller adds order and limit. */
export const selectMessages = (db: Database, where: SQL | undefined) =>
  db
    .select({
      id: conversationMessages.id,
      conversationId: conversationMessages.conversationId,
      senderType: conversationMessages.senderType,
      isInternal: conversationMessages.isInternal,
      authorPrincipalId: conversationMessages.principalId,
      authorName: sql<
        string | null
      >`coalesce(${user.name}, ${principal.displayName})`,
      content: conversationMessages.content,
      contentJson: conversationMessages.contentJson,
      metadata: conversationMessages.metadata,
      attachments: conversationMessages.attachments,
      sendStatus: conversationMessages.sendStatus,
      scheduledSendAt: conversationMessages.scheduledSendAt,
      createdAt: conversationMessages.createdAt,
      editedAt: conversationMessages.editedAt,
      redactedAt: conversationMessages.redactedAt,
      redactedByPrincipalId: conversationMessages.redactedByPrincipalId,
      redactionReason: conversationMessages.redactionReason,
    })
    .from(conversationMessages)
    .leftJoin(principal, eq(principal.id, conversationMessages.principalId))
    .leftJoin(user, eq(user.id, principal.userId))
    .where(where)
    .$dynamic();

type Row = Awaited<
  ReturnType<ReturnType<typeof selectMessages>["execute"]>
>[number];

/** Reaction counts per message, with the caller's own marked. */
export async function reactionsFor(
  db: Database,
  actor: QuillsActor,
  ids: MessageId[],
) {
  if (!ids.length) return new Map<string, z.infer<typeof reactions>>();
  const rows = await db
    .select({
      messageId: conversationMessageReactions.conversationMessageId,
      emoji: conversationMessageReactions.emoji,
      count: count(),
      reacted: sql<boolean>`bool_or(${conversationMessageReactions.principalId} = ${sql.param(actor.principalId, conversationMessageReactions.principalId)})`,
    })
    .from(conversationMessageReactions)
    .where(inArray(conversationMessageReactions.conversationMessageId, ids))
    .groupBy(
      conversationMessageReactions.conversationMessageId,
      conversationMessageReactions.emoji,
    )
    .orderBy(conversationMessageReactions.emoji);
  const map = new Map<string, z.infer<typeof reactions>>();
  for (const { messageId, ...reaction } of rows)
    map.set(messageId, [...(map.get(messageId) ?? []), reaction]);
  return map;
}

/** Top-level embed nodes of a rich message, for example a shared post. */
export const embedsOf = (json: Row["contentJson"]) =>
  (json?.content ?? []).flatMap((node) =>
    node.type === "quackbackEmbed" &&
    typeof node.attrs?.kind === "string" &&
    typeof node.attrs?.id === "string"
      ? [{ kind: node.attrs.kind, id: node.attrs.id }]
      : [],
  );

/** Adds reactions and the caller's flag, with one query each. */
export async function toMessages(
  db: Database,
  actor: QuillsActor,
  rows: Row[],
) {
  const ids = rows.map((row) => row.id);
  const reactionMap = await reactionsFor(db, actor, ids);
  const flags = ids.length
    ? await db
        .select({
          id: conversationMessageFlags.conversationMessageId,
          flaggedAt: conversationMessageFlags.flaggedAt,
        })
        .from(conversationMessageFlags)
        .where(
          and(
            inArray(conversationMessageFlags.conversationMessageId, ids),
            eq(conversationMessageFlags.principalId, actor.principalId),
          ),
        )
    : [];
  const flagMap = new Map(flags.map((flag) => [flag.id, flag.flaggedAt]));
  const redactorIds = [
    ...new Set(
      rows
        .map((row) => row.redactedByPrincipalId)
        .filter((id): id is NonNullable<typeof id> => Boolean(id)),
    ),
  ];
  const [redactors, emailMedia] = await Promise.all([
    redactorIds.length
      ? db
          .select({
            id: principal.id,
            name: sql<
              string | null
            >`coalesce(${user.name}, ${principal.displayName})`,
          })
          .from(principal)
          .leftJoin(user, eq(user.id, principal.userId))
          .where(inArray(principal.id, redactorIds))
      : Promise.resolve([]),
    loadMessageEmailMedia(db, rows),
  ]);
  const redactorMap = new Map(redactors.map((r) => [r.id, r.name]));
  return rows.map(({ contentJson, metadata, attachments, ...row }) => ({
    ...row,
    conversationId: row.conversationId!,
    systemKind: metadata?.systemEvent?.kind ?? null,
    systemActorPrincipalId: metadata?.systemEvent?.actorPrincipalId ?? null,
    emailAuth: metadata?.emailAuth ?? null,
    ...projectEmailMessageFields(row.id, metadata, emailMedia),
    // Only string values: the column also holds other channels' structured metadata.
    widgetMetadata: metadata?.widgetMetadata
      ? Object.fromEntries(
          Object.entries(metadata.widgetMetadata).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : null,
    embeds: embedsOf(contentJson),
    attachments: (attachments ?? []).map((file) => ({
      fileId: file.fileId ?? null,
      name: file.name,
      contentType: file.contentType,
      size: file.size,
    })),
    reactions: reactionMap.get(row.id) ?? [],
    flaggedAt: flagMap.get(row.id) ?? null,
    redactedByName: row.redactedByPrincipalId
      ? (redactorMap.get(row.redactedByPrincipalId) ?? null)
      : null,
  }));
}

export async function loadMessage(
  db: Database,
  actor: QuillsActor,
  id: MessageId,
) {
  const [row] = await selectMessages(db, eq(conversationMessages.id, id));
  if (!row) throw notFound("Message");
  return (await toMessages(db, actor, [row]))[0]!;
}

/** A live message of a conversation (ticket threads belong to the tickets routes). 404 otherwise. */
export async function findMessage(db: Database, id: MessageId) {
  const [message] = await db
    .select({
      id: conversationMessages.id,
      conversationId: conversationMessages.conversationId,
      principalId: conversationMessages.principalId,
      senderType: conversationMessages.senderType,
      isInternal: conversationMessages.isInternal,
      sendStatus: conversationMessages.sendStatus,
      scheduledSendAt: conversationMessages.scheduledSendAt,
      createdAt: conversationMessages.createdAt,
      metadata: conversationMessages.metadata,
      visibility: conversations.visibility,
      ownerPrincipalId: conversations.ownerPrincipalId,
    })
    .from(conversationMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMessages.conversationId),
    )
    .where(
      and(
        eq(conversationMessages.id, id),
        isNotNull(conversationMessages.conversationId),
        isNull(conversationMessages.deletedAt),
        sql`${conversationMessages.sendStatus} <> 'recalled'`,
      ),
    )
    .limit(1);
  if (!message) throw notFound("Message");
  await assertCurrentActorCanViewConversation(
    db,
    {
      id: message.conversationId!,
      visibility: message.visibility,
      ownerPrincipalId: message.ownerPrincipalId,
    },
    "Message",
  );
  return { ...message, conversationId: message.conversationId! };
}

/** Reactions and flags are for content: a system notice is refused. */
export async function findContentMessage(db: Database, id: MessageId) {
  const message = await findMessage(db, id);
  if (message.senderType === "system")
    throw conflict("System notices cannot be changed");
  return message;
}
