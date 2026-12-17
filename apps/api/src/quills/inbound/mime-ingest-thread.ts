import type {
  ConversationId,
  ConversationMessageId,
  FileId,
  PrincipalId,
} from "@kaneo/ids";
import { eq, inArray } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import { conversations } from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import type { MailboxFolderRole } from "../../database/quills/types";
import { recordQuillsChange } from "../events";
import { preview } from "../support/conversation-model";
import { reopened } from "../support/conversation-ops";
import {
  isLiveAutoAckEligible,
  type MailboxIngestTarget,
} from "./mime-ingest-helpers";

function computeThreadUpdatePatch(
  conv: {
    status: string;
    endReason: string | null;
    resolvedAt: Date | null;
    reopenedCount: number;
    waitingSince: Date | null;
  },
  input: {
    folderRole: MailboxFolderRole;
    isSnoozed: boolean;
    isAutomated: boolean;
    isSent: boolean;
    messageAt: Date;
    now: Date;
  },
) {
  if (input.isSent) {
    return { waitingSince: null };
  }
  if (input.folderRole === "spam") {
    return {
      status: "closed" as const,
      endReason: "spam" as const,
      resolvedAt: conv.resolvedAt ?? input.now,
      archivedAt: null,
    };
  }
  if (input.isSnoozed) {
    return { status: "snoozed" as const, snoozedUntil: null, archivedAt: null };
  }
  if (input.folderRole === "archive") return { archivedAt: input.now };
  if (conv.status === "closed" && input.isAutomated) return {};
  return {
    status: "open" as const,
    snoozedUntil: null,
    resolvedAt: null,
    archivedAt: null,
    waitingSince: conv.waitingSince ?? input.messageAt,
    ...reopened(conv as Parameters<typeof reopened>[0], "open"),
  };
}

export async function updateExistingConversation(
  db: Database,
  input: {
    conversationId: ConversationId;
    folderRole: MailboxFolderRole;
    isSnoozed: boolean;
    isStarred: boolean;
    isAutomated: boolean;
    isSent: boolean;
    messageAt: Date;
    bodyPreview: string;
    now: Date;
  },
) {
  const [conv] = await db
    .select({
      id: conversations.id,
      status: conversations.status,
      endReason: conversations.endReason,
      resolvedAt: conversations.resolvedAt,
      reopenedCount: conversations.reopenedCount,
      waitingSince: conversations.waitingSince,
      isStarred: conversations.isStarred,
    })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!conv) return;

  await db
    .update(conversations)
    .set({
      ...computeThreadUpdatePatch(conv, input),
      ...(input.isSent ? {} : { mailboxFolderRole: input.folderRole }),
      isStarred: conv.isStarred || input.isStarred,
      lastMessageAt: input.messageAt,
      lastMessagePreview: input.bodyPreview,
      updatedAt: input.now,
    })
    .where(eq(conversations.id, input.conversationId));
}

export async function attachMessageFiles(
  db: Database,
  messageId: ConversationMessageId,
  attachedAt: Date,
  insertedFiles: ReadonlyArray<{ id: FileId }>,
) {
  if (insertedFiles.length === 0) return;
  await db
    .update(files)
    .set({ messageId, attachedAt })
    .where(
      inArray(
        files.id,
        insertedFiles.map((f) => f.id),
      ),
    );
}

type SyncedConversation = {
  mailbox: MailboxIngestTarget & { ownerPrincipalId: PrincipalId | null };
  folderRole: MailboxFolderRole;
  isSnoozed: boolean;
  isStarred: boolean;
  isSent: boolean;
  automated: { isAutomated: boolean; suppressAutoAck: boolean };
  date: Date | null;
  bodyPreviewSource: string;
  conversationId: ConversationId;
  createdConversation: boolean;
  message: { id: ConversationMessageId; createdAt: Date };
  now: Date;
};
export async function finalizeSyncedConversation(
  db: Database,
  args: SyncedConversation,
) {
  if (!args.createdConversation) {
    await updateExistingConversation(db, {
      conversationId: args.conversationId,
      folderRole: args.folderRole,
      isSnoozed: args.isSnoozed,
      isStarred: args.isStarred,
      isAutomated: args.automated.isAutomated,
      isSent: args.isSent,
      messageAt: args.message.createdAt,
      bodyPreview: preview(args.bodyPreviewSource),
      now: args.now,
    });
  }
  const liveAutoAck = isLiveAutoAckEligible({
    mailbox: args.mailbox,
    folderRole: args.folderRole,
    isSent: args.isSent,
    isAutomated: args.automated.isAutomated || args.automated.suppressAutoAck,
    date: args.date,
    now: args.now,
  });
  await recordQuillsChange(db, null, {
    type: liveAutoAck
      ? "conversation.email_received"
      : "conversation.message_synced",
    entityType: "conversation",
    entityId: args.conversationId,
    payload: {
      conversationId: args.conversationId,
      messageId: args.message.id,
      mailboxId: args.mailbox.id,
      visibility: args.mailbox.accountKind,
      ...(args.mailbox.ownerPrincipalId
        ? { ownerPrincipalId: args.mailbox.ownerPrincipalId }
        : {}),
      opened: String(args.createdConversation),
      syncedFromProvider: "true",
      folderRole: args.folderRole,
    },
    ...(args.mailbox.accountKind === "private"
      ? { context: { private: true } }
      : {}),
  });
}
