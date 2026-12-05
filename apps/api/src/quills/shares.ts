import { and, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { ConversationId, PostId, TicketId } from "@kaneo/ids";
import { itemShares } from "../database/quills/schema/item-shares";
import { apiRouter, type BaseVariables, z } from "../openapi";
import { loadProjects } from "./feedback/visibility";
import { defineQuillsRoute } from "./framework/define-route";
import {
  activeWorkspaceMember,
  workspaceMemberSummaries,
} from "./framework/platform-reads";
import {
  assertTargetVisible,
  entityTypeSchema,
  loadSharedWithMeItems,
  shareTargetCondition,
} from "./shares-helpers";

const shareItemSchema = z.object({
  id: z.string(),
  entityType: entityTypeSchema,
  entityId: z.string(),
  userId: z.string(),
  userName: z.string().nullable(),
  userEmail: z.string().nullable(),
  createdAt: z.string(),
});

const sharedWithMeSchema = z.object({
  posts: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      boardId: z.string(),
      sharedAt: z.string(),
    }),
  ),
  tickets: z.array(
    z.object({
      id: z.string(),
      number: z.number(),
      title: z.string(),
      sharedAt: z.string(),
    }),
  ),
  conversations: z.array(
    z.object({
      id: z.string(),
      subject: z.string().nullable(),
      status: z.string(),
      sharedAt: z.string(),
    }),
  ),
});

const listItemShares = defineQuillsRoute({
  method: "get",
  path: "/shares/{entityType}/{entityId}",
  operationId: "listQuillsItemShares",
  summary: "List item shares",
  description:
    "List workspace members granted explicit item-level access to a post, ticket, or conversation.",
  action: "update",
  callerActions: true,
  params: z.object({
    entityType: entityTypeSchema,
    entityId: z.string().min(1).max(200),
  }),
  response: z.object({ items: z.array(shareItemSchema) }),
  responseDescription: "Item shares",
  errors: { 400: "Invalid entity ID", 404: "Target item not found" },
  load: loadProjects,
  handler: async ({ db, workspaceId, actor, actions, params, loaded }) => {
    const validId = await assertTargetVisible({
      db,
      workspaceId,
      actor,
      actions,
      projects: loaded,
      entityType: params.entityType,
      entityId: params.entityId,
    });
    const rows = await db
      .select({
        id: itemShares.id,
        userId: itemShares.kaneoUserId,
        createdAt: itemShares.createdAt,
      })
      .from(itemShares)
      .where(shareTargetCondition(params.entityType, validId))
      .orderBy(desc(itemShares.createdAt))
      .limit(200);
    return {
      items: rows.map((row) => ({
        id: row.id,
        entityType: params.entityType,
        entityId: validId,
        userId: row.userId,
        userName: null,
        userEmail: null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  },
  after: async (result, { workspaceId }) => {
    const summaries = await workspaceMemberSummaries(
      workspaceId,
      result.items.map((item) => item.userId),
    );
    return {
      items: result.items.map((item) => {
        const info = summaries.get(item.userId);
        return {
          ...item,
          userName: info?.name ?? null,
          userEmail: info?.email ?? null,
        };
      }),
    };
  },
});

const createItemShare = defineQuillsRoute({
  method: "post",
  path: "/shares/{entityType}/{entityId}",
  operationId: "createQuillsItemShare",
  summary: "Share an item with a workspace member",
  description:
    "Grant an active workspace member (including limited collaborators) item-level access to a post, ticket, or conversation.",
  action: "update",
  callerActions: true,
  params: z.object({
    entityType: entityTypeSchema,
    entityId: z.string().min(1).max(200),
  }),
  body: z.object({ userId: z.string().min(1).max(200) }),
  response: shareItemSchema,
  responseDescription: "Created or existing item share",
  errors: {
    400: "Invalid entity ID",
    404: "Target item or workspace member not found",
  },
  load: async ({ workspaceId, userId, body }) => {
    const [projects, member] = await Promise.all([
      loadProjects({ workspaceId, userId }),
      activeWorkspaceMember(workspaceId, body.userId),
    ]);
    if (!member) {
      throw new HTTPException(404, {
        message: "User is not an active member of this workspace",
      });
    }
    return { projects, member };
  },
  event: ({ params, body }, result) => ({
    type: "item_share.created",
    entityType: "item_share",
    entityId: result.id,
    payload: {
      targetType: params.entityType,
      targetId: params.entityId,
      targetUserId: body.userId,
    },
  }),
  handler: async ({ db, workspaceId, actor, actions, params, loaded }) => {
    const validId = await assertTargetVisible({
      db,
      workspaceId,
      actor,
      actions,
      projects: loaded.projects,
      entityType: params.entityType,
      entityId: params.entityId,
    });
    const values = {
      kaneoUserId: loaded.member.userId,
      sharedByPrincipalId: actor.principalId,
      postId: params.entityType === "post" ? (validId as PostId) : null,
      ticketId: params.entityType === "ticket" ? (validId as TicketId) : null,
      conversationId:
        params.entityType === "conversation"
          ? (validId as ConversationId)
          : null,
    };
    await db.insert(itemShares).values(values).onConflictDoNothing();
    const [share] = await db
      .select({
        id: itemShares.id,
        userId: itemShares.kaneoUserId,
        createdAt: itemShares.createdAt,
      })
      .from(itemShares)
      .where(
        and(
          eq(itemShares.kaneoUserId, loaded.member.userId),
          shareTargetCondition(params.entityType, validId),
        ),
      )
      .limit(1);
    if (!share) {
      throw new HTTPException(500, { message: "Failed to persist item share" });
    }
    return {
      id: share.id,
      entityType: params.entityType,
      entityId: validId,
      userId: share.userId,
      userName: loaded.member.name,
      userEmail: loaded.member.email,
      createdAt: share.createdAt.toISOString(),
    };
  },
});

const deleteItemShare = defineQuillsRoute({
  method: "delete",
  path: "/shares/{entityType}/{entityId}/{userId}",
  operationId: "deleteQuillsItemShare",
  summary: "Revoke an item share",
  description:
    "Revoke a workspace member's item-level access to a post, ticket, or conversation.",
  action: "update",
  callerActions: true,
  params: z.object({
    entityType: entityTypeSchema,
    entityId: z.string().min(1).max(200),
    userId: z.string().min(1).max(200),
  }),
  response: z.object({ deleted: z.boolean() }),
  responseDescription: "Revocation result",
  errors: { 400: "Invalid entity ID", 404: "Target item not found" },
  load: loadProjects,
  event: ({ params }, result) =>
    result.deleted
      ? {
          type: "item_share.revoked",
          entityType: "item_share",
          entityId: `${params.entityType}:${params.entityId}:${params.userId}`,
          payload: {
            targetType: params.entityType,
            targetId: params.entityId,
            targetUserId: params.userId,
          },
        }
      : false,
  handler: async ({ db, workspaceId, actor, actions, params, loaded }) => {
    const validId = await assertTargetVisible({
      db,
      workspaceId,
      actor,
      actions,
      projects: loaded,
      entityType: params.entityType,
      entityId: params.entityId,
    });
    const deleted = await db
      .delete(itemShares)
      .where(
        and(
          eq(itemShares.kaneoUserId, params.userId),
          shareTargetCondition(params.entityType, validId),
        ),
      )
      .returning({ id: itemShares.id });
    if (deleted.length === 0) {
      throw new HTTPException(404, { message: "Item share not found" });
    }
    return { deleted: true };
  },
});

const listSharedWithMe = defineQuillsRoute({
  method: "get",
  path: "/shared-with-me",
  operationId: "listQuillsSharedWithMe",
  summary: "List Quills items shared with me",
  description:
    "List feedback posts, support tickets, and conversations explicitly shared with the caller.",
  action: "read",
  allowItemScoped: "read",
  response: sharedWithMeSchema,
  responseDescription: "Items shared with the caller",
  handler: async ({ db, actor }) => {
    const shares = await db
      .select({
        postId: itemShares.postId,
        ticketId: itemShares.ticketId,
        conversationId: itemShares.conversationId,
        createdAt: itemShares.createdAt,
      })
      .from(itemShares)
      .where(eq(itemShares.kaneoUserId, actor.userId))
      .orderBy(desc(itemShares.createdAt))
      .limit(200);

    const postAt = new Map<PostId, string>();
    const ticketAt = new Map<TicketId, string>();
    const convoAt = new Map<ConversationId, string>();
    for (const share of shares) {
      const iso = share.createdAt.toISOString();
      if (share.postId) postAt.set(share.postId, iso);
      if (share.ticketId) ticketAt.set(share.ticketId, iso);
      if (share.conversationId) convoAt.set(share.conversationId, iso);
    }
    return loadSharedWithMeItems(db, postAt, ticketAt, convoAt);
  },
});

const sharesRouter = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listItemShares)
  .openapi(...createItemShare)
  .openapi(...deleteItemShare)
  .openapi(...listSharedWithMe);

export default sharesRouter;
