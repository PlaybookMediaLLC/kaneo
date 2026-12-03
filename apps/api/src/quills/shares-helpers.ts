// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  conversationIdSchema,
  ID_PREFIXES,
  postIdSchema,
  typeIdSchema,
  type ConversationId,
  type PostId,
  type TicketId,
} from "@kaneo/ids";
import { conversations } from "../database/quills/schema/conversation";
import { itemShares } from "../database/quills/schema/item-shares";
import { posts } from "../database/quills/schema/posts";
import { tickets } from "../database/quills/schema/tickets";
import { z } from "../openapi";
import { findPost } from "./feedback/visibility";
import type { Database, QuillsActor } from "./framework/define-route";
import { assertTeamVisible, resolveAllowedTeamIds } from "./support/team-scope";

export const entityTypeSchema = z.enum(["post", "ticket", "conversation"]);
export type ShareEntityType = z.infer<typeof entityTypeSchema>;

const ticketIdSchema = typeIdSchema(ID_PREFIXES.ticket);

export function parseShareEntityId(
  entityType: ShareEntityType,
  entityId: string,
) {
  const schema =
    entityType === "post"
      ? postIdSchema
      : entityType === "ticket"
        ? ticketIdSchema
        : conversationIdSchema;
  const parsed = schema.safeParse(entityId);
  if (!parsed.success) {
    throw new HTTPException(400, {
      message: `Invalid ${entityType} ID format`,
    });
  }
  return parsed.data;
}

export function shareTargetCondition(
  entityType: ShareEntityType,
  entityId: string,
) {
  if (entityType === "post") return eq(itemShares.postId, entityId as PostId);
  if (entityType === "ticket")
    return eq(itemShares.ticketId, entityId as TicketId);
  return eq(itemShares.conversationId, entityId as ConversationId);
}

export async function assertTargetVisible(input: {
  db: Database;
  workspaceId: string;
  actor: QuillsActor;
  actions: ReadonlySet<string>;
  projects: string[];
  entityType: ShareEntityType;
  entityId: string;
}) {
  const { db, workspaceId, actor, actions, projects, entityType } = input;
  const validId = parseShareEntityId(entityType, input.entityId);
  if (entityType === "post") {
    await findPost(db, validId as PostId, projects);
    return validId;
  }
  const allowedTeams = await resolveAllowedTeamIds(
    db,
    workspaceId,
    actor,
    actions,
  );
  if (entityType === "ticket") {
    const [row] = await db
      .select({ id: tickets.id, assigneeTeamId: tickets.assigneeTeamId })
      .from(tickets)
      .where(
        and(eq(tickets.id, validId as TicketId), isNull(tickets.deletedAt)),
      )
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Ticket not found" });
    assertTeamVisible(allowedTeams, row.assigneeTeamId, "Ticket");
    return validId;
  }
  const [row] = await db
    .select({
      id: conversations.id,
      assignedTeamId: conversations.assignedTeamId,
    })
    .from(conversations)
    .where(eq(conversations.id, validId as ConversationId))
    .limit(1);
  if (!row) throw new HTTPException(404, { message: "Conversation not found" });
  assertTeamVisible(allowedTeams, row.assignedTeamId, "Conversation");
  return validId;
}

export async function loadSharedWithMeItems(
  db: Database,
  postAt: Map<PostId, string>,
  ticketAt: Map<TicketId, string>,
  convoAt: Map<ConversationId, string>,
) {
  const [postRows, ticketRows, convoRows] = await Promise.all([
    postAt.size
      ? db
          .select({ id: posts.id, title: posts.title, boardId: posts.boardId })
          .from(posts)
          .where(
            and(inArray(posts.id, [...postAt.keys()]), isNull(posts.deletedAt)),
          )
          .limit(postAt.size)
      : [],
    ticketAt.size
      ? db
          .select({
            id: tickets.id,
            number: tickets.number,
            title: tickets.title,
          })
          .from(tickets)
          .where(
            and(
              inArray(tickets.id, [...ticketAt.keys()]),
              isNull(tickets.deletedAt),
            ),
          )
          .limit(ticketAt.size)
      : [],
    convoAt.size
      ? db
          .select({
            id: conversations.id,
            subject: conversations.subject,
            status: conversations.status,
          })
          .from(conversations)
          .where(inArray(conversations.id, [...convoAt.keys()]))
          .limit(convoAt.size)
      : [],
  ]);

  return {
    posts: postRows.map((row) => ({
      ...row,
      sharedAt: postAt.get(row.id) ?? "",
    })),
    tickets: ticketRows.map((row) => ({
      ...row,
      sharedAt: ticketAt.get(row.id) ?? "",
    })),
    conversations: convoRows.map((row) => ({
      ...row,
      sharedAt: convoAt.get(row.id) ?? "",
    })),
  };
}
