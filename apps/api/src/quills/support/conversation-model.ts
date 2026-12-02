// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  and,
  asc,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
  conversationTagAssignments,
  conversationTags,
} from "../../database/quills/schema/conversation";
import { conversationSummaries } from "../../database/quills/schema/conversation-summary";
import type { Database } from "../framework/define-route";
import { realEmail } from "../directory/customer";

// Shared shapes and reads for the teammate conversation routes.

export type ConversationId = TypeId<"conversation">;
export type PrincipalId = TypeId<"principal">;

export const conversationParams = z.object({
  conversationId: flexibleToTypeIdSchema("conversation").openapi({
    description: "Conversation ID. Accepts the TypeID or its UUID.",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
});
export const messageParams = z.object({
  messageId: flexibleToTypeIdSchema("conversation_msg").openapi({
    description: "Conversation message ID. Accepts the TypeID or its UUID.",
    example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
  }),
});
export const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });
export const conflict = (message: string) =>
  new HTTPException(409, { message });
/** A unique value taken between the check and the write is the declared 409, not a 500. */
export const uniqueConflict =
  (message: string) =>
  (error: unknown): never => {
    const failure = error as { code?: string; cause?: { code?: string } };
    if ((failure.cause?.code ?? failure.code) === "23505")
      throw conflict(message);
    throw error;
  };
export const errors = {
  404: "Conversation or related record not found",
  409: "The conversation is not in the required state",
};

export const statuses = conversations.status.enumValues;
export const priorities = conversations.priority.enumValues;
export const endReasons = [
  "resolved",
  "tracked_as_feedback",
  "duplicate",
  "no_response",
  "spam",
  "other",
] as const;
export const messageText = z.string().trim().min(1).max(10000).openapi({
  description:
    "Message text, as plain text. Leading and trailing whitespace is trimmed. 1 to 10,000 characters.",
  example:
    "I've reset the password on the account. Please try signing in again.",
});
/** `me` or a principal ID; null unassigns. */
export const assigneeInput = z
  .union([z.literal("me"), flexibleToTypeIdSchema("principal")])
  .nullable()
  .openapi({
    description:
      "Teammate to assign: `me` for the caller, a teammate's principal ID (TypeID or UUID), or null to unassign. The teammate must belong to a current workspace member, otherwise the request fails with 404.",
    example: "principal_01m8rxv9wze05sk3n53hn2z16n",
  });

const tagRef = z.object({
  id: z.string().openapi({
    description: "Conversation tag ID.",
    example: "conversation_tag_01m8rxv9wze05sk3nrfb1dvz76",
  }),
  name: z.string().openapi({
    description: "Tag name.",
    example: "Billing",
  }),
  color: z.string().openapi({
    description: "Tag color as a hex code.",
    example: "#6b7280",
  }),
});
export const conversationItem = z.object({
  id: z.string().openapi({
    description: "Conversation ID.",
    example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
  }),
  status: z.enum(statuses).openapi({
    description:
      "Conversation status. `open`: active and waiting on the team or the customer. `snoozed`: set aside until `snoozedUntil`, or until the customer replies when `snoozedUntil` is null. `closed`: ended; `endReason` says why when it was ended with a reason.",
    example: "open",
  }),
  priority: z.enum(priorities).openapi({
    description:
      "Triage priority set by a teammate. `none`: not set (the default). `low`, `medium`, `high`, `urgent`: lowest to highest.",
    example: "high",
  }),
  channel: z.string().openapi({
    description:
      "Channel the conversation is conducted on now: `messenger` (in-app chat from the widget, the portal or a ticket form), `email` or `github`. It can change, for example a widget thread answered by email becomes `email`. `source` keeps where it arrived.",
    example: "messenger",
  }),
  source: z.string().openapi({
    description:
      "Where the conversation arrived from. It never changes. Values in use include `widget`, `portal`, `email`, `github` and `ticket_form`.",
    example: "widget",
  }),
  subject: z.string().nullable().openapi({
    description:
      "Plain-text subject, usually the email subject or the start of the first message. Null when there's none.",
    example: "Can't sign in after resetting my password",
  }),
  lastMessagePreview: z.string().nullable().openapi({
    description:
      "Plain-text preview of the latest customer-visible message, at most 140 characters; longer text is usually cut with an ellipsis. Internal notes never appear here. Null when there's none.",
    example:
      "I tried the reset link twice, but it still says my session expired.",
  }),
  lastMessageAt: responseTimestamp.openapi({
    description:
      "Time of the latest customer-visible message, in ISO 8601 UTC. Internal notes and system notices don't change it. The `recent`, `oldest` and `priority` list sorts use it.",
    example: "2026-03-14T09:26:53.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the conversation was created, in ISO 8601 UTC.",
    example: "2026-03-14T08:02:11.000Z",
  }),
  updatedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the conversation last changed (a message, a state change or an edit), in ISO 8601 UTC. Null when nothing has changed since it was created.",
    example: "2026-03-14T09:26:53.000Z",
  }),
  visitorPrincipalId: z.string().openapi({
    description:
      "Principal ID of the visitor: the customer the conversation is with (its requester).",
    example: "principal_01m8rxv9wze05sk3mrfwrkfn67",
  }),
  visitorName: z.string().nullable().openapi({
    description:
      "Visitor's name: their account name, else their profile display name. Null when neither is set.",
    example: "Dana Whitfield",
  }),
  /** The visitor's profile picture, as posts show their author's. */
  visitorAvatarUrl: z.string().nullable().openapi({
    description:
      "URL of the visitor's profile picture. Null when there's none.",
    example: "https://example.com/avatars/dana.png",
  }),
  visitorEmail: z.string().nullable().openapi({
    description:
      "Best known email address of the visitor: the address stored on the conversation, else the visitor's contact email, else their account email. Placeholder addresses of anonymous visitors are never shown. Null when no real address is known.",
    example: "dana@example.com",
  }),
  isTest: z.boolean().openapi({
    description:
      "True when the visitor is a teammate's test customer. Lists and counts leave test conversations out.",
    example: false,
  }),
  assignedAgentPrincipalId: z.string().nullable().openapi({
    description:
      "Principal ID of the teammate assigned to the conversation. Null when no teammate is assigned. Independent of `assignedTeamId`.",
    example: "principal_01m8rxv9wze05sk3n53hn2z16n",
  }),
  assignedTeamId: z.string().nullable().openapi({
    description:
      "ID of the team the conversation is assigned to. Null when no team is assigned. Independent of `assignedAgentPrincipalId`.",
    example: "team_01m8rxv9wze05sk3nqtd18s18g",
  }),
  unreadCount: z.number().openapi({
    description:
      "Number of customer messages (not deleted) sent after the team's read mark `agentLastReadAt`, or all of them when the team has never read the conversation.",
    example: 2,
  }),
  waitingSince: nullableResponseTimestamp.openapi({
    description:
      "Time the customer started waiting for a teammate's reply, in ISO 8601 UTC. A customer message sets it when it isn't set yet, and so does the AI assistant handing the conversation to the team. A teammate reply clears it. Null when nobody is waiting.",
    example: "2026-03-14T09:20:40.000Z",
  }),
  snoozedUntil: nullableResponseTimestamp.openapi({
    description:
      "Wake time of a snoozed conversation, in ISO 8601 UTC. Null when it isn't snoozed or is snoozed until the customer replies.",
    example: "2026-03-16T08:00:00.000Z",
  }),
  resolvedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the conversation was closed, in ISO 8601 UTC. Null while it's open or snoozed; reopening clears it.",
    example: "2026-03-14T10:05:00.000Z",
  }),
  /** Set while archived: the conversation lists only in the archived view. */
  archivedAt: nullableResponseTimestamp.openapi({
    description:
      "Time a teammate archived the conversation, in ISO 8601 UTC. While set, the conversation lists only in `view=archived`, whatever its status. A new customer message clears it. Null when not archived.",
    example: null,
  }),
  endReason: z.string().nullable().openapi({
    description:
      "Why the conversation was ended: `resolved`, `tracked_as_feedback`, `duplicate`, `no_response`, `spam` or `other`, or `merged` when it was merged into another conversation. Null when it wasn't ended with a reason; reopening clears it.",
    example: "resolved",
  }),
  endNote: z.string().nullable().openapi({
    description:
      "Teammate's free-text note on why the conversation ended. Null when none was given; reopening clears it.",
    example: "Customer confirmed the new password works.",
  }),
  spamReason: z.string().nullable().openapi({
    description:
      "What filed the conversation as spam, such as `manual` (a teammate) or `heuristic` (the automatic content check on arrival). Null unless it was ended as spam; reopening or restoring clears it.",
    example: null,
  }),
  csatRating: z.number().nullable().openapi({
    description:
      "Customer satisfaction rating the visitor gave, from 1 (worst) to 5 (best). Null when not rated.",
    example: 5,
  }),
  forwardParseFailed: z.boolean().openapi({
    description:
      "True when a teammate-forwarded email couldn't be parsed cleanly (for example the original sender's address was stripped), so the requester should be checked. Setting the requester clears it.",
    example: false,
  }),
  agentLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "Team read mark, in ISO 8601 UTC: set when a teammate marks the conversation read or replies, moved back when one marks it unread. Shared by the whole team. Null when never read.",
    example: "2026-03-14T09:25:00.000Z",
  }),
  visitorLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "Time the visitor last read the conversation, in ISO 8601 UTC. Null when never read.",
    example: "2026-03-14T09:24:12.000Z",
  }),
  tags: z.array(tagRef).openapi({
    description:
      "Tags on the conversation, sorted by name. Archived tags are left out.",
  }),
});

export const attributeValue = z
  .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
  .nullable();
export const attributeEntry = z.object({
  key: z.string().openapi({
    description:
      "Attribute key, as defined in the conversation attribute settings.",
    example: "plan",
  }),
  value: attributeValue.openapi({
    description:
      "Stored value: a string, a number, a boolean, a list of strings (multi-select) or null.",
    example: "enterprise",
  }),
  source: z.string().nullable().openapi({
    description:
      "Who set the value, such as `teammate`. Null for a value stored without a source.",
    example: "teammate",
  }),
  at: z.string().nullable().openapi({
    description:
      "Time the value was set, as an ISO 8601 string. Null when no time was stored.",
    example: "2026-03-14T09:30:00.000Z",
  }),
});
export const conversationDetail = conversationItem.extend({
  attributes: z.array(attributeEntry).openapi({
    description:
      "Custom attribute values stored on the conversation. Values of an invalid shape are left out.",
  }),
  translation: z
    .object({
      enabled: z.boolean().openapi({
        description:
          "True when a teammate turned on inbox translation for this conversation.",
        example: false,
      }),
      detectedLanguage: z.string().nullable().openapi({
        description:
          "Language detected from the visitor's messages. Null when no language has been detected.",
        example: null,
      }),
      dismissedAt: nullableResponseTimestamp.openapi({
        description:
          "Time a teammate dismissed the translation suggestion, in ISO 8601 UTC. Null when never dismissed; turning translation on clears it.",
        example: null,
      }),
    })
    .openapi({ description: "Inbox translation state of the conversation." }),
  summary: z.string().nullable().openapi({
    description:
      "AI-generated summary of the conversation. Null until one has been generated.",
    example:
      "Dana can't sign in after a password reset. The team reset the password again and asked her to retry.",
  }),
  summaryUpdatedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the summary was last generated, in ISO 8601 UTC. Null when there's no summary.",
    example: "2026-03-14T09:40:00.000Z",
  }),
  csatComment: z.string().nullable().openapi({
    description:
      "Comment the visitor left with their satisfaction rating. Null when none.",
    example: "Quick and friendly, thanks!",
  }),
});
export const changedConversation = conversationDetail.extend({
  changed: z.boolean().openapi({
    description:
      "True when the request changed the conversation. False for a no-op, which records no event.",
    example: true,
  }),
});

const columns = {
  id: conversations.id,
  status: conversations.status,
  priority: conversations.priority,
  channel: conversations.channel,
  source: conversations.source,
  subject: conversations.subject,
  lastMessagePreview: conversations.lastMessagePreview,
  lastMessageAt: conversations.lastMessageAt,
  createdAt: conversations.createdAt,
  updatedAt: conversations.updatedAt,
  visitorPrincipalId: conversations.visitorPrincipalId,
  visitorName: sql<
    string | null
  >`coalesce(${user.name}, ${principal.displayName})`,
  visitorAvatarUrl: principal.avatarUrl,
  visitorEmail: conversations.visitorEmail,
  contactEmail: principal.contactEmail,
  accountEmail: user.email,
  isTest: sql<boolean>`(${principal.testOwnerPrincipalId} is not null)`,
  assignedAgentPrincipalId: conversations.assignedAgentPrincipalId,
  assignedTeamId: conversations.assignedTeamId,
  waitingSince: conversations.waitingSince,
  snoozedUntil: conversations.snoozedUntil,
  resolvedAt: conversations.resolvedAt,
  archivedAt: conversations.archivedAt,
  endReason: conversations.endReason,
  endNote: conversations.endNote,
  spamReason: conversations.spamReason,
  csatRating: conversations.csatRating,
  forwardParseFailed: conversations.forwardParseFailed,
  agentLastReadAt: conversations.agentLastReadAt,
  visitorLastReadAt: conversations.visitorLastReadAt,
};

/** Conversations joined to their visitor. The caller adds order and limit. */
export const selectConversations = (db: Database, where: SQL | undefined) =>
  db
    .select(columns)
    .from(conversations)
    .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
    .leftJoin(user, eq(user.id, principal.userId))
    .where(where)
    .$dynamic();

/** Lists and counts leave out a teammate's test conversations (the visitor is a test customer). */
export const realConversation = isNull(principal.testOwnerPrincipalId);
/** The same rule as a probe, for queries that do not join the visitor. */
export const notTestConversation = sql`not exists (select 1 from ${principal} test_visitor where test_visitor.id = ${conversations.visitorPrincipalId} and test_visitor.test_owner_principal_id is not null)`;

type Row = Awaited<
  ReturnType<ReturnType<typeof selectConversations>["execute"]>
>[number];

/** Adds unread counts and live tags, with one query each for the page. */
/**
 * A live customer message after the team read mark: what a row's unreadCount counts and the
 * unreadOnly list filter finds. Reads conversations, so the query joins it or correlates it.
 */
export const unreadByTeam = and(
  eq(conversationMessages.senderType, "visitor"),
  eq(conversationMessages.isInternal, false),
  isNull(conversationMessages.deletedAt),
  or(
    isNull(conversations.agentLastReadAt),
    gt(conversationMessages.createdAt, conversations.agentLastReadAt),
  ),
)!;

export async function toItems(db: Database, rows: Row[]) {
  const ids = rows.map((row) => row.id);
  const unread = ids.length
    ? await db
        .select({ id: conversationMessages.conversationId, n: count() })
        .from(conversationMessages)
        .innerJoin(
          conversations,
          eq(conversations.id, conversationMessages.conversationId),
        )
        .where(
          and(inArray(conversationMessages.conversationId, ids), unreadByTeam),
        )
        .groupBy(conversationMessages.conversationId)
    : [];
  const tags = ids.length
    ? await db
        .select({
          conversationId: conversationTagAssignments.conversationId,
          id: conversationTags.id,
          name: conversationTags.name,
          color: conversationTags.color,
        })
        .from(conversationTagAssignments)
        .innerJoin(
          conversationTags,
          eq(conversationTags.id, conversationTagAssignments.conversationTagId),
        )
        .where(
          and(
            inArray(conversationTagAssignments.conversationId, ids),
            isNull(conversationTags.deletedAt),
          ),
        )
        .orderBy(asc(conversationTags.name))
    : [];
  const counts = new Map(unread.map((row) => [row.id, row.n]));
  return rows.map(({ contactEmail, accountEmail, visitorEmail, ...row }) => ({
    ...row,
    visitorEmail:
      realEmail(visitorEmail) ??
      realEmail(contactEmail) ??
      realEmail(accountEmail),
    unreadCount: counts.get(row.id) ?? 0,
    tags: tags
      .filter((tag) => tag.conversationId === row.id)
      .map(({ conversationId: _, ...tag }) => tag),
  }));
}

/** A conversation of this workspace, or 404. `lock` holds the row for a read-modify-write. */
export async function findConversation(
  db: Database,
  id: ConversationId,
  lock = false,
) {
  const query = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .limit(1);
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw notFound("Conversation");
  return row;
}
export type Conversation = Awaited<ReturnType<typeof findConversation>>;

/** Unwraps `{ v, src, at }` envelopes; skips values that are not attribute values. */
export function attributeEntries(values: Record<string, unknown>) {
  return Object.entries(values).flatMap(([key, raw]) => {
    const envelope =
      raw !== null &&
      typeof raw === "object" &&
      !Array.isArray(raw) &&
      "v" in raw &&
      typeof (raw as { src?: unknown }).src === "string"
        ? (raw as { v: unknown; src: string; at?: unknown })
        : undefined;
    const value = attributeValue.safeParse(envelope ? envelope.v : raw);
    return value.success
      ? [
          {
            key,
            value: value.data,
            source: envelope?.src ?? null,
            at: typeof envelope?.at === "string" ? envelope.at : null,
          },
        ]
      : [];
  });
}

/** One conversation with its tags, attributes, summary and translation state. 404 when missing. */
export async function loadConversation(db: Database, id: ConversationId) {
  const [row] = await selectConversations(db, eq(conversations.id, id)).limit(
    1,
  );
  if (!row) throw notFound("Conversation");
  const [item] = await toItems(db, [row]);
  const [extra] = await db
    .select({
      customAttributes: conversations.customAttributes,
      translationEnabled: conversations.translationEnabled,
      detectedLanguage: conversations.detectedCustomerLanguage,
      dismissedAt: conversations.translationDismissedAt,
      csatComment: conversations.csatComment,
      summary: conversationSummaries.summary,
      summaryUpdatedAt: conversationSummaries.updatedAt,
    })
    .from(conversations)
    .leftJoin(
      conversationSummaries,
      eq(conversationSummaries.conversationId, conversations.id),
    )
    .where(eq(conversations.id, id));
  return {
    ...item!,
    attributes: attributeEntries(extra!.customAttributes),
    translation: {
      enabled: extra!.translationEnabled,
      detectedLanguage: extra!.detectedLanguage,
      dismissedAt: extra!.dismissedAt,
    },
    summary: extra!.summary,
    summaryUpdatedAt: extra!.summaryUpdatedAt,
    csatComment: extra!.csatComment,
  };
}

type Metadata = NonNullable<
  (typeof conversationMessages.$inferInsert)["metadata"]
>;
export type SystemEvent = NonNullable<Metadata["systemEvent"]>;

/** An author-less transcript notice. `internal` keeps it on the team side only. */
export async function systemNotice(
  db: Database,
  conversationId: ConversationId,
  content: string,
  options: { internal?: boolean; event?: SystemEvent } = {},
) {
  await db.insert(conversationMessages).values({
    conversationId,
    principalId: null,
    senderType: "system",
    content,
    isInternal: options.internal ?? false,
    metadata: options.event ? { systemEvent: options.event } : null,
  });
}

/** A display name for transcript notices. */
export async function principalName(db: Database, id: PrincipalId) {
  const [row] = await db
    .select({ name: principal.displayName })
    .from(principal)
    .where(eq(principal.id, id));
  return row?.name ?? "A teammate";
}

/** The teammate principals of current workspace members among `ids`. */
export async function currentTeammates(
  db: Database,
  members: readonly string[],
  ids: readonly PrincipalId[],
) {
  if (!ids.length || !members.length) return [];
  return db
    .select({ id: principal.id, name: principal.displayName })
    .from(principal)
    .where(
      and(
        inArray(principal.id, [...ids]),
        isNotNull(principal.kaneoUserId),
        inArray(principal.kaneoUserId, [...members]),
      ),
    );
}

/** The plain-text list preview the inbox shows. */
export const preview = (content: string) =>
  content.length > 140 ? `${content.slice(0, 139)}…` : content;
