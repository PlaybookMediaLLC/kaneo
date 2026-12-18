import { and, eq, gt, sql } from "drizzle-orm";
import { typeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../openapi";
import { conversations } from "../../../database/quills/schema/conversation";
import { kvStore } from "../../../database/quills/schema/kv";
import { hashToken } from "../../framework/audience";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { recordCsat, type ConversationId, type PrincipalId } from "./model";
import { portalPaths } from "../../portal/paths";

// CSAT over email (public, the token is the credential). The token format is the one of
// portal/unsubscribe-token.ts: 32 random bytes, only the SHA-256 hash stored, 30 days. A GET only
// checks the token, because mail scanners open every link; the rating needs a POST, which spends it.
// Like the unsubscribe preview, the GET carries the token in its query, so access logs can hold a
// token that can still rate until it is spent or expires.

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const keyOf = (token: string) => `support:csat-token:${hashToken(token)}`;
const claims = z.object({
  conversationId: typeIdSchema("conversation"),
  principalId: typeIdSchema("principal"),
});

/** Stores the hash of a new single-use rating token for the conversation's visitor, and returns the token. */
export async function mintCsatToken(
  db: Database,
  conversationId: ConversationId,
  principalId: PrincipalId,
) {
  const token = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64url");
  await db.insert(kvStore).values({
    workspaceKey: "_",
    key: keyOf(token),
    value: { conversationId, principalId },
    expiresAt: new Date(Date.now() + TTL_MS),
    principalId,
  });
  return token;
}

/**
 * The five rating links of a CSAT mail (rating 1 to 5), on the portal's rating page, as in the
 * source (`/csat?token=&rating=`). They share one token; the page checks it and POSTs the rating,
 * which spends it. Opening a link changes nothing, because mail scanners open every link.
 */
export const csatRatingUrls = (workspaceId: string, token: string) =>
  [1, 2, 3, 4, 5].map((rating) =>
    portalPaths.csat(workspaceId, token, rating),
  ) as [string, string, string, string, string];

/** The live token's conversation, still owned by the token's visitor, or undefined. */
async function liveClaims(db: Database, token: string, lock = false) {
  const query = db
    .select({ value: kvStore.value })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, keyOf(token)),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  const [row] = await (lock ? query.for("update") : query);
  const parsed = claims.safeParse(row?.value);
  if (!parsed.success) return undefined;
  const conversationQuery = db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, parsed.data.conversationId),
        eq(conversations.visitorPrincipalId, parsed.data.principalId),
        eq(conversations.visibility, "shared"),
      ),
    )
    .limit(1);
  const [conversation] = await (lock
    ? conversationQuery.for("update")
    : conversationQuery);
  return conversation;
}

const token = z.string().min(20).max(200).openapi({
  description:
    "Rating token from the link in the satisfaction survey email, 20 to 200 characters. Single use, valid for 30 days, and only for the conversation it was issued for.",
  example: "dGhpcy1pcy1hLWZha2UtY3NhdC10b2tlbi1leGFtcGxl",
});

const validate = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/support/csat-email",
  operationId: "validateQuillsCsatEmailToken",
  summary: "Check a CSAT email link",
  description:
    "Checks whether a satisfaction survey link can still rate its conversation, without spending the token, so a mail scanner that opens the link can't rate. `valid` is false for an unknown, used or expired token, and when the conversation no longer belongs to the token's customer. Anyone with the link may call it: the token is the credential, and no sign-in or switch applies, so the link keeps working with the portal off. The token travels in the query string, so it can appear in access logs.",
  action: "read",
  query: z.object({ token }),
  response: z.object({
    valid: z.boolean().openapi({
      description: "Whether the token can still rate its conversation.",
      example: true,
    }),
  }),
  responseDescription: "Whether the link can still rate",
  handler: async ({ db, query }) => ({
    valid: Boolean(await liveClaims(db, query.token)),
  }),
});

const record = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/support/csat-email",
  operationId: "recordQuillsCsatViaToken",
  summary: "Rate a conversation from a CSAT email link",
  description:
    "Rates a conversation from the link in a satisfaction survey email and spends the token, so each link rates once. As in the widget and portal, the conversation's first rating and its time stay, and a comment can be added once; each change adds an internal note with the rating for the team. When the first rating is at or below the workspace's low-score threshold (default 2) and automatic follow-up is on (the default), also opens a high-priority back-office ticket linked to the conversation, except for test visitors. An unknown, used or expired token answers 200 with `recorded: false`. Records a `conversation.csat_submitted` event when something changed, plus a `ticket.created` event for a follow-up ticket. Anyone with the link may call it: the token is the credential, and no sign-in or switch applies. Limited to 20 attempts per 10 minutes per client IP address, failed ones included (429).",
  action: "update",
  rateLimit: { limit: 20, windowSeconds: 600 },
  body: z.object({
    token,
    rating: z.number().int().min(1).max(5).openapi({
      description:
        "Satisfaction rating, a whole number from 1 (worst) to 5 (best). Ignored when the conversation is already rated.",
      example: 5,
    }),
    comment: z.string().max(2000).optional().openapi({
      description:
        "Optional comment, up to 2,000 characters; surrounding whitespace is trimmed and a blank comment is ignored. Kept only when the conversation has no comment yet.",
      example: "Solved on the first reply.",
    }),
  }),
  response: z.object({
    recorded: z.boolean().openapi({
      description:
        "Whether the token was valid and spent. False for an unknown, used or expired token.",
      example: true,
    }),
    /** The token holder's own conversation; null when nothing was recorded. */
    conversationId: z.string().nullable().openapi({
      description:
        "ID of the rated conversation. Null when nothing was recorded.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
    rating: z.number().nullable().openapi({
      description:
        "Stored rating, from 1 to 5: the conversation's first rating, which may differ from the one sent. Null when nothing was recorded.",
      example: 5,
    }),
    changed: z.boolean().openapi({
      description:
        "Whether a rating or a comment was stored. False when the request added nothing to an already rated conversation, or when nothing was recorded.",
      example: true,
    }),
  }),
  responseDescription: "The outcome",
  event: (_input, result, raw) => {
    if (!result.changed || result.conversationId === null) return false;
    const extra = raw as {
      isLow?: boolean;
      followUpTicketId?: string | null;
    };
    const csatEvent = {
      type: "conversation.csat_submitted" as const,
      entityType: "conversation" as const,
      entityId: result.conversationId,
      payload: {
        rating: String(result.rating),
        via: "email",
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
        entityId: result.conversationId,
        payload: {
          rating: String(result.rating),
          via: "email",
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
          conversationId: result.conversationId,
        },
      });
    }
    return events.length === 1 ? csatEvent : events;
  },
  handler: async ({ db, body }) => {
    const conversation = await liveClaims(db, body.token, true);
    if (!conversation)
      return {
        recorded: false,
        conversationId: null,
        rating: null,
        changed: false,
      };
    await db
      .delete(kvStore)
      .where(
        and(eq(kvStore.workspaceKey, "_"), eq(kvStore.key, keyOf(body.token))),
      );
    const result = await recordCsat(
      db,
      conversation,
      body.rating,
      body.comment,
    );
    return { recorded: true, ...result, conversationId: conversation.id };
  },
});

export default apiRouter()
  .openapi(...validate)
  .openapi(...record);
