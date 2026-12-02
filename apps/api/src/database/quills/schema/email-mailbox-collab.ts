import {
  typeIdColumn,
  typeIdColumnNullable,
  typeIdWithDefault,
} from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";
import { conversations } from "./conversation";
import { emailMailboxes } from "./email-mailboxes";
import { files } from "./files";
import { teams } from "./teams";

/**
 * Single-conversation share grants for private Collab mailbox threads (#301).
 * Exactly one of `shared_with_principal_id` or `shared_with_team_id` is non-null.
 */
export const conversationShares = quillsSchema
  .table(
    "conversation_shares",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("cshr")("id").notNull(),
      conversationId: typeIdColumn("conversation")("conversation_id").notNull(),
      sharedWithPrincipalId: typeIdColumnNullable("principal")(
        "shared_with_principal_id",
      ),
      sharedWithTeamId: typeIdColumnNullable("team")("shared_with_team_id"),
      sharedByPrincipalId: typeIdColumnNullable("principal")(
        "shared_by_principal_id",
      ),
      canReply: boolean("can_reply").notNull().default(true),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "conversation_shares_conversation_fkey",
        columns: [table.workspaceId, table.conversationId],
        foreignColumns: [conversations.workspaceId, conversations.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "conversation_shares_principal_fkey",
        columns: [table.workspaceId, table.sharedWithPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "conversation_shares_team_fkey",
        columns: [table.workspaceId, table.sharedWithTeamId],
        foreignColumns: [teams.workspaceId, teams.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "conversation_shares_shared_by_fkey",
        columns: [table.workspaceId, table.sharedByPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      check(
        "conversation_shares_target_xor_check",
        sql`num_nonnulls(${table.sharedWithPrincipalId}, ${table.sharedWithTeamId}) = 1`,
      ),
      uniqueIndex("conversation_shares_principal_uq")
        .on(
          table.workspaceId,
          table.conversationId,
          table.sharedWithPrincipalId,
        )
        .where(sql`${table.sharedWithPrincipalId} IS NOT NULL`),
      uniqueIndex("conversation_shares_team_uq")
        .on(table.workspaceId, table.conversationId, table.sharedWithTeamId)
        .where(sql`${table.sharedWithTeamId} IS NOT NULL`),
      index("conversation_shares_conversation_idx").on(
        table.workspaceId,
        table.conversationId,
      ),
      index("conversation_shares_with_principal_idx")
        .on(table.workspaceId, table.sharedWithPrincipalId)
        .where(sql`${table.sharedWithPrincipalId} IS NOT NULL`),
      index("conversation_shares_with_team_idx")
        .on(table.workspaceId, table.sharedWithTeamId)
        .where(sql`${table.sharedWithTeamId} IS NOT NULL`),
      index("conversation_shares_shared_by_idx")
        .on(table.workspaceId, table.sharedByPrincipalId)
        .where(sql`${table.sharedByPrincipalId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Synced email drafts for two-way mailbox draft sync (strictly email replies; NEVER internal notes) (#301).
 */
export const conversationDrafts = quillsSchema
  .table(
    "conversation_drafts",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("cdrf")("id").notNull(),
      conversationId: typeIdColumn("conversation")("conversation_id").notNull(),
      mailboxId: typeIdColumnNullable("mbx")("mailbox_id"),
      authorPrincipalId: typeIdColumn("principal")(
        "author_principal_id",
      ).notNull(),
      providerDraftId: text("provider_draft_id"),
      toAddresses: jsonb("to_addresses")
        .$type<string[]>()
        .notNull()
        .default([]),
      ccAddresses: jsonb("cc_addresses")
        .$type<string[]>()
        .notNull()
        .default([]),
      bccAddresses: jsonb("bcc_addresses")
        .$type<string[]>()
        .notNull()
        .default([]),
      subject: text("subject"),
      bodyText: text("body_text").notNull().default(""),
      bodyHtml: text("body_html"),
      syncedAt: timestamp("synced_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      foreignKey({
        name: "conversation_drafts_conversation_fkey",
        columns: [table.workspaceId, table.conversationId],
        foreignColumns: [conversations.workspaceId, conversations.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "conversation_drafts_mailbox_fkey",
        columns: [table.workspaceId, table.mailboxId],
        foreignColumns: [emailMailboxes.workspaceId, emailMailboxes.id],
      }).onDelete("set null"),
      foreignKey({
        name: "conversation_drafts_author_fkey",
        columns: [table.workspaceId, table.authorPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("cascade"),
      uniqueIndex("conversation_drafts_conv_author_uq").on(
        table.workspaceId,
        table.conversationId,
        table.authorPrincipalId,
      ),
      uniqueIndex("conversation_drafts_provider_draft_uq")
        .on(table.workspaceId, table.mailboxId, table.providerDraftId)
        .where(
          sql`${table.mailboxId} IS NOT NULL AND ${table.providerDraftId} IS NOT NULL`,
        ),
      index("conversation_drafts_mailbox_idx")
        .on(table.workspaceId, table.mailboxId)
        .where(sql`${table.mailboxId} IS NOT NULL`),
      index("conversation_drafts_author_idx").on(
        table.workspaceId,
        table.authorPrincipalId,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

/**
 * Join table anchoring attachments to multi-day drafts so `jobs/retention.ts` never reaps them (#301).
 */
export const conversationDraftFiles = quillsSchema
  .table(
    "conversation_draft_files",
    {
      workspaceId: workspaceColumn(),
      draftId: typeIdColumn("cdrf")("draft_id").notNull(),
      fileId: typeIdColumn("file")("file_id").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.draftId, table.fileId] }),
      foreignKey({
        name: "conversation_draft_files_draft_fkey",
        columns: [table.workspaceId, table.draftId],
        foreignColumns: [conversationDrafts.workspaceId, conversationDrafts.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "conversation_draft_files_file_fkey",
        columns: [table.workspaceId, table.fileId],
        foreignColumns: [files.workspaceId, files.id],
      }).onDelete("cascade"),
      index("conversation_draft_files_file_idx").on(
        table.workspaceId,
        table.fileId,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type ConversationShareRow = typeof conversationShares.$inferSelect;
export type ConversationDraftRow = typeof conversationDrafts.$inferSelect;
