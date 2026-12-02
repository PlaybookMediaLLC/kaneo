import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { conversationShares } from "../../database/quills/schema/email-mailboxes";
import { teams } from "../../database/quills/schema/teams";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  conversationParams,
  findConversation,
} from "../support/conversation-model";
import { assertConversationVisible } from "../support/visibility";
import { conversationShareSchema } from "./schemas";

const shareParams = conversationParams.extend({
  shareId: flexibleToTypeIdSchema("cshr"),
});

function toShareItem(row: typeof conversationShares.$inferSelect) {
  return {
    id: row.id,
    conversationId: row.conversationId,
    principalId: row.sharedWithPrincipalId,
    teamId: row.sharedWithTeamId,
    canReply: row.canReply,
    sharedByPrincipalId: row.sharedByPrincipalId,
    createdAt: row.createdAt,
  };
}

const listShares = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/shares",
  operationId: "listQuillsConversationShares",
  summary: "List explicit teammate or team shares on a private conversation",
  action: "read",
  params: conversationParams,
  response: z.object({ items: z.array(conversationShareSchema) }),
  responseDescription: "Active shares on the conversation",
  errors: { 403: "Insufficient permission", 404: "Conversation not found" },
  handler: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId);
    await assertConversationVisible(db, conv, actor);
    const items = await db
      .select()
      .from(conversationShares)
      .where(eq(conversationShares.conversationId, conv.id))
      .orderBy(desc(conversationShares.createdAt));
    return { items: items.map(toShareItem) };
  },
});

async function assertShareTargetExists(
  db: Database,
  target: {
    principalId?: typeof principal.$inferSelect.id;
    teamId?: typeof teams.$inferSelect.id;
  },
) {
  if (target.principalId) {
    const [member] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(
        and(
          eq(principal.id, target.principalId),
          isNotNull(principal.kaneoUserId),
        ),
      )
      .limit(1);
    if (!member) {
      throw new HTTPException(404, { message: "Teammate not found." });
    }
    return;
  }
  if (target.teamId) {
    const [team] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.id, target.teamId), isNull(teams.deletedAt)))
      .limit(1);
    if (!team) throw new HTTPException(404, { message: "Team not found." });
  }
}

const addShare = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/shares",
  operationId: "shareQuillsConversation",
  summary: "Share a private conversation with a teammate or team",
  description:
    "Owner-only: grants read-only or reply access to a teammate principal or team.",
  action: "update",
  params: conversationParams,
  body: z
    .object({
      principalId: flexibleToTypeIdSchema("principal").optional(),
      teamId: flexibleToTypeIdSchema("team").optional(),
      canReply: z.boolean().default(false),
    })
    .refine(
      (b) => Boolean(b.principalId) !== Boolean(b.teamId),
      "Specify exactly one of principalId or teamId",
    ),
  response: z.object({ share: conversationShareSchema }),
  responseDescription: "Created or updated share",
  errors: {
    400: "Invalid share target or conversation is not private",
    403: "Only the private conversation owner can manage shares",
    404: "Conversation not found",
  },
  event: ({ params }, result) => ({
    type: "conversation.share_added",
    entityType: "conversation_share",
    entityId: result.share.id,
    payload: {
      conversationId: params.conversationId,
      canReply: result.share.canReply ? "true" : "false",
    },
    context: { private: true },
  }),
  handler: async ({ db, actor, params, body }) => {
    const conv = await findConversation(db, params.conversationId, true);
    if (conv.visibility !== "private") {
      throw new HTTPException(400, {
        message:
          "Only private mailbox conversations support per-thread sharing.",
      });
    }
    if (conv.ownerPrincipalId !== actor.principalId) {
      throw new HTTPException(403, {
        message: "Only the conversation owner can share this thread.",
      });
    }
    await assertShareTargetExists(db, body);
    const existingCond = body.principalId
      ? and(
          eq(conversationShares.conversationId, conv.id),
          eq(conversationShares.sharedWithPrincipalId, body.principalId),
        )
      : and(
          eq(conversationShares.conversationId, conv.id),
          eq(conversationShares.sharedWithTeamId, body.teamId!),
        );
    const [existing] = await db
      .select()
      .from(conversationShares)
      .where(existingCond)
      .limit(1);
    if (existing) {
      const [updated] = await db
        .update(conversationShares)
        .set({ canReply: body.canReply })
        .where(eq(conversationShares.id, existing.id))
        .returning();
      return { share: toShareItem(updated!) };
    }
    const [created] = await db
      .insert(conversationShares)
      .values({
        conversationId: conv.id,
        sharedWithPrincipalId: body.principalId ?? null,
        sharedWithTeamId: body.teamId ?? null,
        canReply: body.canReply,
        sharedByPrincipalId: actor.principalId,
      })
      .returning();
    return { share: toShareItem(created!) };
  },
});

const revokeShare = defineQuillsRoute({
  method: "delete",
  path: "/conversations/{conversationId}/shares/{shareId}",
  operationId: "revokeQuillsConversationShare",
  summary: "Revoke a share on a private conversation",
  action: "update",
  params: shareParams,
  response: z.object({
    revoked: z.boolean(),
    shareId: z.string(),
    revokedPrincipalId: z.string().nullable(),
    revokedTeamId: z.string().nullable(),
  }),
  responseDescription: "Revoked share confirmation",
  errors: {
    403: "Only the conversation owner can revoke shares",
    404: "Conversation or share not found",
  },
  event: ({ params }, result) => ({
    type: "conversation.share_revoked",
    entityType: "conversation_share",
    entityId: params.shareId,
    payload: {
      conversationId: params.conversationId,
      ...(result.revokedPrincipalId
        ? { revokedPrincipalId: result.revokedPrincipalId }
        : {}),
      ...(result.revokedTeamId ? { revokedTeamId: result.revokedTeamId } : {}),
    },
    context: { private: true },
  }),
  handler: async ({ db, actor, params }) => {
    const conv = await findConversation(db, params.conversationId, true);
    if (conv.ownerPrincipalId !== actor.principalId) {
      throw new HTTPException(403, {
        message: "Only the conversation owner can revoke shares.",
      });
    }
    const [deleted] = await db
      .delete(conversationShares)
      .where(
        and(
          eq(conversationShares.id, params.shareId),
          eq(conversationShares.conversationId, conv.id),
        ),
      )
      .returning({
        id: conversationShares.id,
        principalId: conversationShares.sharedWithPrincipalId,
        teamId: conversationShares.sharedWithTeamId,
      });
    if (!deleted) throw new HTTPException(404, { message: "Share not found" });
    return {
      revoked: true,
      shareId: deleted.id,
      revokedPrincipalId: deleted.principalId,
      revokedTeamId: deleted.teamId,
    };
  },
});

export const conversationSharesRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listShares)
  .openapi(...addShare)
  .openapi(...revokeShare);
