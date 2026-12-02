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
} from "../../database/quills/schema/conversation";
import type { Database, QuillsActor } from "../framework/define-route";
import { conflict, notFound } from "./conversation-model";

// Message shapes for teammates. Reactions, flags and internal notes are team-only:
// a later customer route must not reuse this projection.

export type MessageId = TypeId<"conversation_msg">;
export const reactionEmojis = ["👍", "❤️", "🎉", "😄", "🤔", "👀"] as const;
const emailAuthResults = ["pass", "fail", "none"] as const;

const reactions = z
  .array(
    z.object({
      emoji: z.string().openapi({
        description: "Reaction emoji. One of 👍, ❤️, 🎉, 😄, 🤔 and 👀.",
        example: "👍",
      }),
      count: z.number().openapi({
        description: "Number of teammates who reacted with this emoji.",
        example: 2,
      }),
      reacted: z.boolean().openapi({
        description: "Whether the caller is one of them.",
        example: true,
      }),
    }),
  )
  .openapi({
    description:
      "Teammate reactions, one entry per emoji in use, sorted by emoji. Team-only. Empty when nobody reacted.",
  });
export const messageSchema = z
  .object({
    id: z.string().openapi({
      description: "Message ID.",
      example: "conversation_msg_01m8rxy505fewvz40t65v0ybzw",
    }),
    conversationId: z.string().openapi({
      description: "ID of the conversation the message belongs to.",
      example: "conversation_01m8rxy504fewvz40pjgj60e1r",
    }),
    senderType: z.enum(conversationMessages.senderType.enumValues).openapi({
      description:
        "Who wrote the message. `visitor`: the customer. `agent`: the team side, a teammate or the AI assistant. `system`: an automatic notice with no human author, such as an assignment or a status change.",
      example: "agent",
    }),
    /** Team-only: an internal note or a team-only notice. */
    isInternal: z.boolean().openapi({
      description:
        "Whether the message is team-only: an internal note or a team-only system notice. The customer never sees it.",
      example: false,
    }),
    authorPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the author, a customer or a teammate. Null for system notices.",
      example: "principal_01m8rxy505fewvz41crbgqs67r",
    }),
    authorName: z.string().nullable().openapi({
      description:
        "Author's display name: the account name, else the profile's display name. Null for system notices and for authors with no name.",
      example: "Dana Whitfield",
    }),
    content: z.string().openapi({
      description:
        "Plain-text body. Empty for a message that only embeds a card, such as a shared feedback post. After a text redaction it holds the replacement text, `[Redacted]` by default.",
      example:
        "Thanks for the details. I've reset your invite, so please try the link again.",
    }),
    systemKind: z.string().nullable().openapi({
      description:
        "Kind of system notice: `chat_ended` (resolved), `chat_reopened`, `assigned`, `assistant_handoff`, `ticket_status_changed`, `ticket_linked`, `ticket_created`, `assistant_action_expired`, `external_linked`, `external_unlinked`, `external_status_changed`, `priority_changed`, `snoozed`, `csat_submitted` or `away_reply`. Null for messages that aren't system notices, and for notices stored without a kind, such as a team assignment.",
      example: "assigned",
    }),
    /** The teammate who resolved or reopened, on those notices; null otherwise and on older rows. */
    systemActorPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who resolved or reopened the conversation, on `chat_ended` and `chat_reopened` notices. Null on other messages, on notices caused by automation or the customer, and on older notices.",
      example: "principal_01m8rxy505fewvz41pk221r0d3",
    }),
    /** The receiving server's SPF, DKIM and DMARC results of an inbound email; null otherwise. */
    emailAuth: z
      .object({
        spf: z.enum(emailAuthResults).openapi({
          description: "SPF result: `pass`, `fail` or `none` (no result).",
          example: "pass",
        }),
        dkim: z.enum(emailAuthResults).openapi({
          description: "DKIM result: `pass`, `fail` or `none` (no result).",
          example: "pass",
        }),
        dmarc: z.enum(emailAuthResults).openapi({
          description: "DMARC result: `pass`, `fail` or `none` (no result).",
          example: "none",
        }),
      })
      .nullable()
      .openapi({
        description:
          "SPF, DKIM and DMARC results that the receiving mail server reported for an inbound email. Null for messages that didn't arrive by email.",
      }),
    /** Host-page context that the widget sent with a visitor's message, such as pageUrl and browser. */
    widgetMetadata: z
      .record(z.string(), z.string())
      .nullable()
      .openapi({
        description:
          "Host-page context that the widget sent with a visitor's message, such as `pageUrl` and the browser, as key-value pairs. Only string values are returned. Null when none was sent.",
        example: {
          pageUrl: "https://app.example.com/settings/billing",
          browser: "Firefox 133",
        },
      }),
    embeds: z
      .array(
        z.object({
          kind: z.string().openapi({
            description: "Type of the embedded record, such as `post`.",
            example: "post",
          }),
          id: z.string().openapi({
            description: "ID of the embedded record, as stored in the message.",
            example: "post_01m8rxy505fewvz428qxstz0z3",
          }),
        }),
      )
      .openapi({
        description:
          "Cards embedded at the top level of the message's rich content, in order, such as a shared feedback post. Empty for plain messages.",
      }),
    attachments: z
      .array(
        z.object({
          fileId: z.string().nullable().openapi({
            description:
              "ID of the stored file. Null for attachments written before the file pipeline and for inline images taken from rich content.",
            example: "file_01m8rxy505fewvz41w7gqgp4p1",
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
          "Files attached to the message, in the order they were attached. Empty for text-only messages and once a redaction removed them.",
      }),
    reactions,
    flaggedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the caller saved the message for later, in ISO 8601 UTC. Personal to the caller. Null when the caller hasn't saved it.",
      example: "2026-03-14T09:30:12.000Z",
    }),
    sendStatus: z.enum(["sent", "scheduled", "recalled"]).openapi({
      description:
        "Delivery state. `sent`: in the thread, and visible to the customer unless it's internal. `scheduled`: a reply held for undo-send or a scheduled send; the customer doesn't see it until it's released. `recalled`: a held reply that was recalled before it went out.",
      example: "sent",
    }),
    scheduledSendAt: nullableResponseTimestamp.openapi({
      description:
        "Time a held reply is or was due to go out, in ISO 8601 UTC. Kept after the reply is released or recalled. Null for messages that were never held.",
      example: "2026-03-14T09:27:23.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description:
        "Time the message was posted, in ISO 8601 UTC. For a held reply that was released, the release time.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    editedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the body was last edited, in ISO 8601 UTC. Null if it was never edited.",
      example: "2026-03-14T09:41:05.000Z",
    }),
    redactedAt: nullableResponseTimestamp.openapi({
      description:
        "Time a teammate redacted the message's text or attachments, in ISO 8601 UTC. Null if it was never redacted.",
      example: "2026-03-15T11:02:44.000Z",
    }),
    redactedByPrincipalId: z.string().nullable().openapi({
      description:
        "Principal ID of the teammate who redacted the message. Null if it was never redacted.",
      example: "principal_01m8rxy505fewvz41pk221r0d3",
    }),
    redactedByName: z.string().nullable().openapi({
      description:
        "Display name of the teammate who redacted the message. Null if it was never redacted or the teammate has no name.",
      example: "Priya Natarajan",
    }),
    redactionReason: z.string().nullable().openapi({
      description:
        "Reason the teammate gave for the redaction. Null if the message was never redacted.",
      example: "Customer shared a card number",
    }),
  })
  .openapi({
    description:
      "A conversation message as teammates see it, including team-only data: internal notes, reactions and the caller's saved-for-later mark.",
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
  const redactors = redactorIds.length
    ? await db
        .select({
          id: principal.id,
          name: sql<
            string | null
          >`coalesce(${user.name}, ${principal.displayName})`,
        })
        .from(principal)
        .leftJoin(user, eq(user.id, principal.userId))
        .where(inArray(principal.id, redactorIds))
    : [];
  const redactorMap = new Map(redactors.map((r) => [r.id, r.name]));
  return rows.map(({ contentJson, metadata, attachments, ...row }) => ({
    ...row,
    conversationId: row.conversationId!,
    systemKind: metadata?.systemEvent?.kind ?? null,
    systemActorPrincipalId: metadata?.systemEvent?.actorPrincipalId ?? null,
    emailAuth: metadata?.emailAuth ?? null,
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
    })
    .from(conversationMessages)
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
  return { ...message, conversationId: message.conversationId! };
}

/** Reactions and flags are for content: a system notice is refused. */
export async function findContentMessage(db: Database, id: MessageId) {
  const message = await findMessage(db, id);
  if (message.senderType === "system")
    throw conflict("System notices cannot be changed");
  return message;
}
