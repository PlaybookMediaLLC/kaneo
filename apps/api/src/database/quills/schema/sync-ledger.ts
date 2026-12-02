import { typeIdColumnNullable } from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { workItemLinks } from "./work-item-links";

export const SYNC_LEDGER_DIRECTIONS = [
  "inbound",
  "outbound",
  "internal",
] as const;
export type SyncLedgerDirection = (typeof SYNC_LEDGER_DIRECTIONS)[number];

export const SYNC_LEDGER_STATUSES = [
  "applied",
  "dropped_echo",
  "skipped",
  "failed",
] as const;
export type SyncLedgerStatus = (typeof SYNC_LEDGER_STATUSES)[number];

export interface SyncLedgerDetails {
  reason?: string;
  fromStatus?: string;
  toStatus?: string;
  columnId?: string;
  source?: string;
}

/**
 * Durable sync ledger recording every outbound, inbound, and internal status-sync hop (#297).
 * Uses natural composite PK (workspace_id, hop_key) for idempotency and stores canonical
 * provider_ref + origin + entity_version so echo loops are deterministically suppressed.
 */
export const syncLedger = quillsSchema
  .table(
    "sync_ledger",
    {
      workspaceId: workspaceColumn(),
      hopKey: text("hop_key").notNull(),
      eventId: text("event_id").notNull(),
      linkId: typeIdColumnNullable("wil")("link_id"),
      entityType: text("entity_type").notNull(),
      entityId: text("entity_id").notNull(),
      entityVersion: text("entity_version").notNull(),
      origin: text("origin").notNull(),
      providerRef: text("provider_ref"),
      direction: text("direction").$type<SyncLedgerDirection>().notNull(),
      status: text("status")
        .$type<SyncLedgerStatus>()
        .notNull()
        .default("applied"),
      details: jsonb("details")
        .$type<SyncLedgerDetails>()
        .notNull()
        .default({}),
      createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.hopKey] }),
      foreignKey({
        name: "sync_ledger_link_fk",
        columns: [table.workspaceId, table.linkId],
        foreignColumns: [workItemLinks.workspaceId, workItemLinks.id],
      }).onDelete("set null"),
      index("sync_ledger_ws_entity_created_idx").on(
        table.workspaceId,
        table.entityType,
        table.entityId,
        table.createdAt,
      ),
      index("sync_ledger_ws_provider_ref_idx")
        .on(table.workspaceId, table.providerRef, table.createdAt)
        .where(sql`${table.providerRef} IS NOT NULL`),
      index("sync_ledger_ws_created_idx").on(
        table.workspaceId,
        table.createdAt,
      ),
      index("sync_ledger_link_fk_idx")
        .on(table.workspaceId, table.linkId)
        .where(sql`${table.linkId} IS NOT NULL`),
      check(
        "sync_ledger_direction_check",
        sql`${table.direction} IN ('inbound', 'outbound', 'internal')`,
      ),
      check(
        "sync_ledger_status_check",
        sql`${table.status} IN ('applied', 'dropped_echo', 'skipped', 'failed')`,
      ),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type SyncLedgerRow = typeof syncLedger.$inferSelect;
export type NewSyncLedgerRow = typeof syncLedger.$inferInsert;
