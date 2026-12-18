import { typeIdColumn } from "@kaneo/ids/drizzle";
import {
  foreignKey,
  integer,
  jsonb,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { principal } from "./auth";
import { conversationMessages } from "./conversation";
import type { MacroAction } from "./macros";

export const replyFollowUps = quillsSchema
  .table(
    "reply_follow_ups",
    {
      workspaceId: workspaceColumn(),
      principalId: typeIdColumn("principal")("principal_id").notNull(),
      version: integer("version").notNull(),
      presets: jsonb("presets")
        .$type<{ name: string; actions: MacroAction[] }[]>()
        .notNull(),
      defaultName: text("default_name"),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.principalId] }),
      foreignKey({
        columns: [t.workspaceId, t.principalId],
        foreignColumns: [principal.workspaceId, principal.id],
      }).onDelete("cascade"),
      workspacePolicy(t.workspaceId),
    ],
  )
  .enableRLS();

// Keep pending actions out of message metadata, transcripts and customer exports.
export const pendingReplyActions = quillsSchema
  .table(
    "pending_reply_actions",
    {
      workspaceId: workspaceColumn(),
      messageId: typeIdColumn("conversation_msg")("message_id").notNull(),
      actions: jsonb("actions").$type<MacroAction[]>().notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.messageId] }),
      foreignKey({
        columns: [t.workspaceId, t.messageId],
        foreignColumns: [
          conversationMessages.workspaceId,
          conversationMessages.id,
        ],
      }).onDelete("cascade"),
      workspacePolicy(t.workspaceId),
    ],
  )
  .enableRLS();
