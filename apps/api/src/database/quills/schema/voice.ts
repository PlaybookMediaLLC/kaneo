import {
  typeIdColumn,
  typeIdColumnNullable,
  typeIdWithDefault,
} from "@kaneo/ids/drizzle";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { channelAccounts } from "./channel-accounts";
import { conversations } from "./conversation";

export const VOICE_PROVIDERS = ["twilio", "sip", "webrtc"] as const;
export type VoiceProvider = (typeof VOICE_PROVIDERS)[number];

export const VOICE_DIRECTIONS = ["inbound", "outbound"] as const;
export type VoiceDirection = (typeof VOICE_DIRECTIONS)[number];

export const VOICE_CALL_STATUSES = [
  "ringing",
  "in_progress",
  "completed",
  "handed_off",
  "failed",
  "no_answer",
] as const;
export type VoiceCallStatus = (typeof VOICE_CALL_STATUSES)[number];

/**
 * Voice call sessions linked to inbox conversations (Twilio, SIP, WebRTC).
 */
export const voiceCallSessions = quillsSchema
  .table(
    "voice_call_sessions",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("vc_call")("id").notNull(),
      conversationId: typeIdColumn("conversation")("conversation_id").notNull(),
      channelAccountId:
        typeIdColumnNullable("channel_account")("channel_account_id"),
      provider: text("provider", { enum: VOICE_PROVIDERS }).notNull(),
      externalCallId: text("external_call_id").notNull(),
      direction: text("direction", { enum: VOICE_DIRECTIONS })
        .notNull()
        .default("inbound"),
      fromNumber: text("from_number").notNull(),
      toNumber: text("to_number").notNull(),
      status: text("status", { enum: VOICE_CALL_STATUSES })
        .notNull()
        .default("ringing"),
      durationSecs: integer("duration_secs").notNull().default(0),
      recordingUrl: text("recording_url"),
      handoffReason: text("handoff_reason"),
      metadata: jsonb("metadata")
        .$type<Record<string, unknown>>()
        .notNull()
        .default({}),
      startedAt: timestamp("started_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      endedAt: timestamp("ended_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.workspaceId, table.id] }),
      unique("voice_call_sessions_workspace_provider_external_unique").on(
        table.workspaceId,
        table.provider,
        table.externalCallId,
      ),
      foreignKey({
        name: "voice_call_sessions_conversation_id_fkey",
        columns: [table.workspaceId, table.conversationId],
        foreignColumns: [conversations.workspaceId, conversations.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "voice_call_sessions_channel_account_id_fkey",
        columns: [table.workspaceId, table.channelAccountId],
        foreignColumns: [channelAccounts.workspaceId, channelAccounts.id],
      }).onDelete("set null"),
      check(
        "voice_call_sessions_provider_check",
        sql`${table.provider} IN ('twilio','sip','webrtc')`,
      ),
      check(
        "voice_call_sessions_direction_check",
        sql`${table.direction} IN ('inbound','outbound')`,
      ),
      check(
        "voice_call_sessions_status_check",
        sql`${table.status} IN ('ringing','in_progress','completed','handed_off','failed','no_answer')`,
      ),
      check(
        "voice_call_sessions_duration_secs_check",
        sql`${table.durationSecs} >= 0`,
      ),
      index("voice_call_sessions_workspace_conversation_idx").on(
        table.workspaceId,
        table.conversationId,
      ),
      index("voice_call_sessions_channel_account_fk_idx")
        .on(table.workspaceId, table.channelAccountId)
        .where(sql`${table.channelAccountId} IS NOT NULL`),
      workspacePolicy(table.workspaceId),
    ],
  )
  .enableRLS();

export type VoiceCallSession = typeof voiceCallSessions.$inferSelect;
export type NewVoiceCallSession = typeof voiceCallSessions.$inferInsert;
