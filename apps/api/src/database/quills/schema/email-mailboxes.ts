import { typeIdColumnNullable, typeIdWithDefault } from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";
import { teams } from "./teams";

function emailMailboxChecks(table: {
  provider: unknown;
  accountKind: unknown;
  status: unknown;
  ownerPrincipalId: unknown;
}) {
  return [
    check(
      "email_mailboxes_provider_check",
      sql`${table.provider} IN ('gmail', 'microsoft365', 'imap')`,
    ),
    check(
      "email_mailboxes_account_kind_check",
      sql`${table.accountKind} IN ('shared', 'private')`,
    ),
    check(
      "email_mailboxes_status_check",
      sql`${table.status} IN ('active', 'degraded', 'error', 'stalled', 'disconnected')`,
    ),
    check(
      "email_mailboxes_owner_kind_check",
      sql`(${table.accountKind} = 'shared' AND ${table.ownerPrincipalId} IS NULL) OR (${table.accountKind} = 'private' AND (${table.ownerPrincipalId} IS NOT NULL OR ${table.status} = 'disconnected'))`,
    ),
  ];
}

function emailMailboxPollingIndexes(table: {
  workspaceId: Parameters<ReturnType<typeof index>["on"]>[0];
  status: unknown;
  nextPollAt: Parameters<ReturnType<typeof index>["on"]>[0];
  syncStallAt: Parameters<ReturnType<typeof index>["on"]>[0];
  syncStallAlertedAt: unknown;
  noInboundAlertAt: Parameters<ReturnType<typeof index>["on"]>[0];
  noInboundAlertedAt: unknown;
  ownerPrincipalId: Parameters<ReturnType<typeof index>["on"]>[0];
  owningTeamId: Parameters<ReturnType<typeof index>["on"]>[0];
}) {
  return [
    index("email_mailboxes_next_poll_idx")
      .on(table.nextPollAt, table.workspaceId)
      .where(
        sql`${table.status} IN ('active', 'degraded', 'stalled') AND ${table.nextPollAt} IS NOT NULL`,
      ),
    index("email_mailboxes_sync_stall_idx")
      .on(table.syncStallAt, table.workspaceId)
      .where(
        sql`${table.syncStallAt} IS NOT NULL AND ${table.syncStallAlertedAt} IS NULL`,
      ),
    index("email_mailboxes_no_inbound_idx")
      .on(table.noInboundAlertAt, table.workspaceId)
      .where(
        sql`${table.noInboundAlertAt} IS NOT NULL AND ${table.noInboundAlertedAt} IS NULL`,
      ),
    index("email_mailboxes_owner_principal_idx")
      .on(table.workspaceId, table.ownerPrincipalId)
      .where(sql`${table.ownerPrincipalId} IS NOT NULL`),
    index("email_mailboxes_owning_team_idx")
      .on(table.workspaceId, table.owningTeamId)
      .where(sql`${table.owningTeamId} IS NOT NULL`),
  ];
}

export type EmailMailboxProvider = "gmail" | "microsoft365" | "imap";
export type MailboxProvider = EmailMailboxProvider;
export type EmailMailboxAccountKind = "shared" | "private";
export type EmailMailboxStatus =
  | "active"
  | "degraded"
  | "error"
  | "stalled"
  | "disconnected";
export type MailboxFolderRole =
  | "inbox"
  | "sent"
  | "archive"
  | "spam"
  | "drafts";

export interface MailboxProviderConfig {
  imapHost?: string;
  imapPort?: number;
  imapTls?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpTls?: boolean;
  appendToSent?: boolean;
  tenantId?: string;
  mailboxPath?: string;
  aliases?: string[];
  folderOverrides?: Partial<Record<MailboxFolderRole, string>>;
  [key: string]: unknown;
}

export interface ImapFolderCursor {
  providerFolderId: string;
  uidValidity: string | number;
  lastUid: number;
  highestModseq?: string;
  backfillUid?: number;
}

export interface MailboxSyncCursor {
  historyId?: string;
  gmailHistoryId?: string;
  snoozedThreadIds?: string[];
  gmailSnoozedThreadIds?: string[];
  deltaLinks?: Partial<Record<MailboxFolderRole, string>>;
  m365DeltaLinks?: Partial<Record<MailboxFolderRole, string>>;
  folderIds?: Partial<Record<MailboxFolderRole, string>>;
  imapFolders?: Partial<Record<MailboxFolderRole, ImapFolderCursor>>;
  initialWindowDone?: boolean;
  backfillCursor?: string | null;
  backfillComplete?: boolean;
  [key: string]: unknown;
}

export interface MailboxPoisonEntry {
  externalMessageId: string;
  errorCode: string;
  failedAt: string;
}

export interface MailboxHealthRunSummary {
  at: string;
  ok: boolean;
  ingested: number;
  skipped?: number;
  errorCode?: string;
}

export interface MailboxHealthMeta {
  recentRuns?: MailboxHealthRunSummary[];
  poisonMessages?: MailboxPoisonEntry[];
  [key: string]: unknown;
}

/**
 * Connected shared or personal (Collab) mailbox (Gmail, Microsoft 365, IMAP/SMTP) (#301).
 * `ai_enabled` defaults to `false` so Collab/private mailboxes stay behind the AI firewall.
 */
export const emailMailboxes = quillsSchema
  .table(
    "email_mailboxes",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("mbx")("id").notNull(),
      provider: text("provider").$type<EmailMailboxProvider>().notNull(),
      accountKind: text("account_kind")
        .$type<EmailMailboxAccountKind>()
        .notNull(),
      ownerPrincipalId: typeIdColumnNullable("principal")("owner_principal_id"),
      owningTeamId: typeIdColumnNullable("team")("owning_team_id"),
      emailAddress: text("email_address").notNull(),
      displayName: text("display_name"),
      status: text("status")
        .$type<EmailMailboxStatus>()
        .notNull()
        .default("active"),
      aiEnabled: boolean("ai_enabled").notNull().default(false),
      encryptedCredentials: text("encrypted_credentials"),
      providerConfig: jsonb("provider_config")
        .$type<MailboxProviderConfig>()
        .notNull()
        .default({}),
      syncCursor: jsonb("sync_cursor")
        .$type<MailboxSyncCursor>()
        .notNull()
        .default({}),
      healthMeta: jsonb("health_meta")
        .$type<MailboxHealthMeta>()
        .notNull()
        .default({}),
      nextPollAt: timestamp("next_poll_at", { withTimezone: true }),
      lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
      lastInboundAt: timestamp("last_inbound_at", { withTimezone: true }),
      lastErrorCode: text("last_error_code"),
      consecutiveFailures: integer("consecutive_failures").notNull().default(0),
      syncStallAlertMinutes: integer("sync_stall_alert_minutes").default(60),
      syncStallAt: timestamp("sync_stall_at", { withTimezone: true }),
      syncStallAlertedAt: timestamp("sync_stall_alerted_at", {
        withTimezone: true,
      }),
      noInboundAlertMinutes: integer("no_inbound_alert_minutes"),
      noInboundRespectOfficeHours: boolean("no_inbound_respect_office_hours")
        .notNull()
        .default(true),
      noInboundAlertAt: timestamp("no_inbound_alert_at", {
        withTimezone: true,
      }),
      noInboundAlertedAt: timestamp("no_inbound_alerted_at", {
        withTimezone: true,
      }),
      disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),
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
        name: "email_mailboxes_owner_principal_fkey",
        columns: [table.workspaceId, table.ownerPrincipalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("set null"),
      foreignKey({
        name: "email_mailboxes_owning_team_fkey",
        columns: [table.workspaceId, table.owningTeamId],
        foreignColumns: [teams.workspaceId, teams.id],
      }).onDelete("set null"),
      uniqueIndex("email_mailboxes_shared_active_uq")
        .on(table.workspaceId, sql`lower(${table.emailAddress})`)
        .where(
          sql`${table.accountKind} = 'shared' AND ${table.status} <> 'disconnected'`,
        ),
      uniqueIndex("email_mailboxes_private_active_uq")
        .on(
          table.workspaceId,
          table.ownerPrincipalId,
          sql`lower(${table.emailAddress})`,
        )
        .where(
          sql`${table.accountKind} = 'private' AND ${table.status} <> 'disconnected'`,
        ),
      ...emailMailboxChecks(table),
      ...emailMailboxPollingIndexes(table),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type EmailMailboxRow = typeof emailMailboxes.$inferSelect;
export {
  conversationDraftFiles,
  conversationDrafts,
  conversationShares,
  type ConversationDraftRow,
  type ConversationShareRow,
} from "./email-mailbox-collab";
