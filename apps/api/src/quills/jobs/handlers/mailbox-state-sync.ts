import type { ConversationId, EmailMailboxId } from "@kaneo/ids";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "../../../openapi";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { conversationMessages } from "../../../database/quills/schema/conversation";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import type { JobQueueRow } from "../../../database/quills/schema/job-queue";
import type { MailboxFolderRole } from "../../../database/quills/types";
import { openMailboxCredentials } from "../../framework/mailbox-crypto";
import {
  getMailboxAdapter,
  withFreshMailboxAuth,
} from "../../framework/mailbox-providers";
import type {
  MailboxCredentials,
  ProviderDraftInput,
} from "../../framework/mailbox-providers/types";
import { finishQuillsJob } from "../queue";

export type MailboxStateSyncRequest =
  | {
      kind: "read";
      externalMessageId?: string;
      externalThreadId?: string | null;
      conversationId?: ConversationId;
      read: boolean;
    }
  | {
      kind: "star";
      externalMessageId?: string;
      externalThreadId?: string | null;
      conversationId?: ConversationId;
      starred: boolean;
    }
  | {
      kind: "move";
      externalMessageId?: string;
      externalThreadId?: string | null;
      conversationId?: ConversationId;
      folderRole: MailboxFolderRole;
      fromFolderRole?: MailboxFolderRole | null;
    };

async function loadMailboxCtx(workspaceId: string, mailboxId: EmailMailboxId) {
  const [row] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select()
      .from(emailMailboxes)
      .where(eq(emailMailboxes.id, mailboxId))
      .limit(1),
  );
  if (!row || row.status === "disconnected" || !row.encryptedCredentials) {
    return null;
  }
  const opened = openMailboxCredentials<MailboxCredentials>(
    { workspaceId, mailboxId: row.id },
    row.encryptedCredentials,
  );
  if (!opened) return null;
  return {
    row,
    ctx: {
      workspaceId,
      mailboxId: row.id,
      provider: row.provider,
      emailAddress: row.emailAddress,
      credentials: opened.credentials,
      providerConfig: row.providerConfig,
      cursor: row.syncCursor,
      maxMessages: 1,
    },
  };
}

async function resolveExternalIds(
  workspaceId: string,
  action: MailboxStateSyncRequest,
): Promise<{
  externalMessageId: string;
  externalThreadId: string | null;
} | null> {
  if (action.externalMessageId) {
    return {
      externalMessageId: action.externalMessageId,
      externalThreadId: action.externalThreadId ?? null,
    };
  }
  if (!action.conversationId) return null;
  const [msg] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select({
        externalMessageId: conversationMessages.externalMessageId,
        externalThreadId: conversationMessages.externalThreadId,
      })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, action.conversationId!),
          isNotNull(conversationMessages.externalMessageId),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(desc(conversationMessages.createdAt))
      .limit(1),
  );
  if (!msg?.externalMessageId) return null;
  return {
    externalMessageId: msg.externalMessageId,
    externalThreadId: msg.externalThreadId,
  };
}

/** Propagates a local read/star/move/spam-rescue action back to the mail provider (#301). */
export async function syncLocalStateToProvider(
  workspaceId: string,
  mailboxId: EmailMailboxId,
  action: MailboxStateSyncRequest,
): Promise<boolean> {
  const ext = await resolveExternalIds(workspaceId, action);
  if (!ext) return false;
  const loaded = await loadMailboxCtx(workspaceId, mailboxId);
  if (!loaded) return false;
  const adapter = getMailboxAdapter(loaded.row.provider);
  await withFreshMailboxAuth(loaded.ctx, (fresh) =>
    adapter.applyStateAction(fresh, {
      ...action,
      externalMessageId: ext.externalMessageId,
      externalThreadId: ext.externalThreadId,
    }),
  );
  return true;
}

/** Creates or updates a synced provider draft (NEVER called for internal notes!). */
export async function syncDraftToProvider(
  workspaceId: string,
  mailboxId: EmailMailboxId,
  draft: ProviderDraftInput,
): Promise<string | null> {
  const loaded = await loadMailboxCtx(workspaceId, mailboxId);
  if (!loaded) return null;
  const adapter = getMailboxAdapter(loaded.row.provider);
  const res = await withFreshMailboxAuth(loaded.ctx, (fresh) =>
    adapter.upsertDraft(fresh, draft),
  );
  return res.providerDraftId;
}

/** Deletes a synced provider draft when discarded or sent. */
export async function deleteDraftAtProvider(
  workspaceId: string,
  mailboxId: EmailMailboxId,
  providerDraftId: string,
): Promise<void> {
  const loaded = await loadMailboxCtx(workspaceId, mailboxId);
  if (!loaded) return;
  const adapter = getMailboxAdapter(loaded.row.provider);
  await withFreshMailboxAuth(loaded.ctx, (fresh) =>
    adapter.deleteDraft(fresh, providerDraftId),
  );
}

const mailboxStateJobSchema = z.union([
  z.object({
    mailboxStateSync: z.literal("1"),
    mailboxId: z.string().min(1),
    actionJson: z.string().min(2),
  }),
  z.object({
    mailboxDraftDelete: z.literal("1"),
    mailboxId: z.string().min(1),
    providerDraftId: z.string().min(1),
  }),
]);

/** Worker handler for transactional mailbox state sync and post-reply provider draft cleanup. */
export async function runMailboxStateJob(
  workspaceId: string,
  job: JobQueueRow,
): Promise<void> {
  const parsed = mailboxStateJobSchema.parse(job.payload);
  try {
    if ("mailboxStateSync" in parsed) {
      const action = JSON.parse(parsed.actionJson) as MailboxStateSyncRequest;
      await syncLocalStateToProvider(
        workspaceId,
        parsed.mailboxId as EmailMailboxId,
        action,
      );
    } else {
      await deleteDraftAtProvider(
        workspaceId,
        parsed.mailboxId as EmailMailboxId,
        parsed.providerDraftId,
      );
    }
    await withQuillsSystemWorkspace(workspaceId, (db) =>
      finishQuillsJob(db, job.id, job.leaseToken!),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await withQuillsSystemWorkspace(workspaceId, (db) =>
      finishQuillsJob(db, job.id, job.leaseToken!, msg, false),
    );
  }
}
