import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";
import { conversations } from "./conversation";
import { posts } from "./posts";
import { tickets } from "./tickets";

/**
 * Explicit per-item shares granting a limited_collaborator read/comment access
 * to a single Quills post, ticket, or conversation (#94).
 */
export const itemShares = quillsSchema
  .table(
    "item_shares",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("item_share")("id").notNull(),
      postId: typeIdColumnNullable("post")("post_id"),
      ticketId: typeIdColumnNullable("ticket")("ticket_id"),
      conversationId: typeIdColumnNullable("conversation")("conversation_id"),
      kaneoUserId: text("kaneo_user_id").notNull(),
      sharedByPrincipalId: typeIdColumnNullable("principal")(
        "shared_by_principal_id",
      ),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "item_shares_post_fk",
        columns: [table.workspaceId, table.postId],
        foreignColumns: [posts.workspaceId, posts.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "item_shares_ticket_fk",
        columns: [table.workspaceId, table.ticketId],
        foreignColumns: [tickets.workspaceId, tickets.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "item_shares_conversation_fk",
        columns: [table.workspaceId, table.conversationId],
        foreignColumns: [conversations.workspaceId, conversations.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "item_shares_shared_by_principal_fk",
        columns: [table.workspaceId, table.sharedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "item_shares_exactly_one_target",
        sql`num_nonnulls(${table.postId}, ${table.ticketId}, ${table.conversationId}) = 1`,
      ),
      uniqueIndex("item_shares_post_user_unique")
        .on(table.workspaceId, table.postId, table.kaneoUserId)
        .where(sql`${table.postId} IS NOT NULL`),
      uniqueIndex("item_shares_ticket_user_unique")
        .on(table.workspaceId, table.ticketId, table.kaneoUserId)
        .where(sql`${table.ticketId} IS NOT NULL`),
      uniqueIndex("item_shares_conversation_user_unique")
        .on(table.workspaceId, table.conversationId, table.kaneoUserId)
        .where(sql`${table.conversationId} IS NOT NULL`),
      index("item_shares_kaneo_user_id_fk_idx").on(table.kaneoUserId),
      index("item_shares_shared_by_principal_fk_idx")
        .on(table.workspaceId, table.sharedByPrincipalId)
        .where(sql`${table.sharedByPrincipalId} IS NOT NULL`),
      index("item_shares_workspace_user_idx").on(
        table.workspaceId,
        table.kaneoUserId,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type ItemShare = typeof itemShares.$inferSelect;
export type NewItemShare = typeof itemShares.$inferInsert;
