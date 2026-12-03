import { type ConversationId, type EmailMailboxId, toUuid } from "@kaneo/ids";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { conversationMessages } from "../../../database/quills/schema/conversation";
import type { ProviderStateDelta } from "../../framework/mailbox-providers/types";

interface DeltaPatchRow {
  conversation_id: string;
  set_starred: boolean;
  is_starred: boolean | null;
  set_read: boolean;
  is_read: boolean | null;
  set_status: boolean;
  status: string | null;
  set_archived: boolean;
  archived_at: string | null;
  set_snoozed_until: boolean;
  set_resolved: boolean;
  resolved_at: string | null;
  end_reason: string | null;
  set_folder: boolean;
  folder_role: string | null;
}

function buildPatchRow(
  conversationId: ConversationId,
  delta: ProviderStateDelta,
  nowIso: string,
): DeltaPatchRow {
  const row: DeltaPatchRow = {
    conversation_id: toUuid(conversationId),
    set_starred: delta.isStarred !== undefined,
    is_starred: delta.isStarred ?? null,
    set_read: delta.isRead !== undefined,
    is_read: delta.isRead ?? null,
    set_status: false,
    status: null,
    set_archived: false,
    archived_at: null,
    set_snoozed_until: false,
    set_resolved: false,
    resolved_at: null,
    end_reason: null,
    set_folder: false,
    folder_role: null,
  };
  applySnoozeDelta(row, delta);
  applyFolderDelta(row, delta, nowIso);
  return row;
}

function applySnoozeDelta(row: DeltaPatchRow, delta: ProviderStateDelta) {
  if (delta.isSnoozed === true) {
    // OpenDesk #533: Gmail snooze -> status='snoozed', NOT archived!
    row.set_status = true;
    row.status = "snoozed";
    row.set_snoozed_until = true;
    row.set_archived = true;
    row.archived_at = null;
  } else if (delta.isSnoozed === false) {
    row.set_status = true;
    row.status = "open";
    row.set_snoozed_until = true;
    row.set_archived = true;
    row.archived_at = null;
  }
}

function applyFolderDelta(
  row: DeltaPatchRow,
  delta: ProviderStateDelta,
  nowIso: string,
) {
  if (delta.folderRole === "spam") {
    row.set_status = true;
    row.status = "closed";
    row.set_resolved = true;
    row.resolved_at = nowIso;
    row.end_reason = "spam";
    row.set_archived = true;
    row.archived_at = null;
    row.set_folder = true;
    row.folder_role = "spam";
  } else if (delta.folderRole === "archive") {
    row.set_archived = true;
    row.archived_at = nowIso;
    row.set_folder = true;
    row.folder_role = "archive";
  } else if (delta.folderRole === "inbox") {
    row.set_status = true;
    row.status = "open";
    row.set_archived = true;
    row.archived_at = null;
    row.set_resolved = true;
    row.resolved_at = null;
    row.end_reason = null;
    row.set_folder = true;
    row.folder_role = "inbox";
  }
}

async function executeDeltaPatchSql(
  tx: Parameters<Parameters<typeof withQuillsSystemWorkspace>[1]>[0],
  rows: readonly DeltaPatchRow[],
  nowIso: string,
) {
  const payload = JSON.stringify(rows);
  await tx.execute(sql`
    UPDATE quills.conversations AS c
    SET
      updated_at = ${nowIso}::timestamptz,
      is_starred = CASE WHEN d.set_starred THEN d.is_starred ELSE c.is_starred END,
      agent_last_read_at = CASE
        WHEN d.set_read AND d.is_read THEN ${nowIso}::timestamptz
        WHEN d.set_read AND NOT d.is_read THEN NULL
        ELSE c.agent_last_read_at
      END,
      status = CASE WHEN d.set_status THEN d.status ELSE c.status END,
      archived_at = CASE WHEN d.set_archived THEN d.archived_at::timestamptz ELSE c.archived_at END,
      snoozed_until = CASE WHEN d.set_snoozed_until THEN NULL ELSE c.snoozed_until END,
      resolved_at = CASE WHEN d.set_resolved THEN d.resolved_at::timestamptz ELSE c.resolved_at END,
      end_reason = CASE WHEN d.set_resolved THEN d.end_reason ELSE c.end_reason END,
      mailbox_folder_role = CASE WHEN d.set_folder THEN d.folder_role ELSE c.mailbox_folder_role END
    FROM jsonb_to_recordset(${payload}::jsonb) AS d(
      conversation_id uuid, set_starred boolean, is_starred boolean,
      set_read boolean, is_read boolean, set_status boolean, status text,
      set_archived boolean, archived_at text, set_snoozed_until boolean,
      set_resolved boolean, resolved_at text, end_reason text,
      set_folder boolean, folder_role text
    )
    WHERE c.id = d.conversation_id
  `);
}

function mapDeltasToRows(
  rows: ReadonlyArray<{
    conversationId: ConversationId | null;
    externalMessageId: string | null;
    externalThreadId: string | null;
  }>,
  deltas: readonly ProviderStateDelta[],
  nowIso: string,
): DeltaPatchRow[] {
  const byMsg = new Map<string, ConversationId>();
  const byThread = new Map<string, ConversationId>();
  for (const r of rows) {
    if (!r.conversationId) continue;
    if (r.externalMessageId) byMsg.set(r.externalMessageId, r.conversationId);
    if (r.externalThreadId) byThread.set(r.externalThreadId, r.conversationId);
  }
  const byConv = new Map<ConversationId, DeltaPatchRow>();
  for (const delta of deltas) {
    const cid =
      (delta.externalMessageId
        ? byMsg.get(delta.externalMessageId)
        : undefined) ??
      (delta.externalThreadId
        ? byThread.get(delta.externalThreadId)
        : undefined);
    if (cid) byConv.set(cid, buildPatchRow(cid, delta, nowIso));
  }
  return [...byConv.values()];
}

/**
 * Applies provider state deltas (read/star/snooze/folder moves) in O(1) SQL queries:
 * one batched `inArray` lookup + one batched `jsonb_to_recordset` UPDATE.
 */
export async function applyProviderStateDeltas(
  workspaceId: string,
  mailboxId: EmailMailboxId,
  deltas: readonly ProviderStateDelta[],
  now: Date,
): Promise<void> {
  if (deltas.length === 0) return;
  const extMsgIds = [
    ...new Set(deltas.map((d) => d.externalMessageId).filter(Boolean)),
  ] as string[];
  const extThreadIds = [
    ...new Set(deltas.map((d) => d.externalThreadId).filter(Boolean)),
  ] as string[];
  if (extMsgIds.length === 0 && extThreadIds.length === 0) return;

  await withQuillsSystemWorkspace(workspaceId, async (tx) => {
    const conds = [
      extMsgIds.length > 0
        ? inArray(conversationMessages.externalMessageId, extMsgIds)
        : undefined,
      extThreadIds.length > 0
        ? inArray(conversationMessages.externalThreadId, extThreadIds)
        : undefined,
    ].filter(Boolean);

    const rows = await tx
      .select({
        conversationId: conversationMessages.conversationId,
        externalMessageId: conversationMessages.externalMessageId,
        externalThreadId: conversationMessages.externalThreadId,
      })
      .from(conversationMessages)
      .where(and(eq(conversationMessages.mailboxId, mailboxId), or(...conds)));

    const nowIso = now.toISOString();
    const patchRows = mapDeltasToRows(rows, deltas, nowIso);
    if (patchRows.length > 0) {
      await executeDeltaPatchSql(tx, patchRows, nowIso);
    }
  });
}
