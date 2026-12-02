import { fromUuid, type EmailMailboxId } from "@kaneo/ids";
import { sql } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { listRunnableMailboxWorkspaces } from "../framework/platform-reads";
import { runMailboxHealthSweep } from "./handlers/mailbox-health-sweep";
import { runMailboxSyncForMailbox } from "./handlers/mailbox-sync";

const MAX_CONCURRENT_WORKSPACES = 4;
const MAX_MAILBOXES_PER_WORKSPACE_PASS = 10;

async function drainWorkspaceMailboxes(workspaceId: string): Promise<number> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 5 * 60_000);
  const claimed = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx.execute<{ id: string }>(sql`
      UPDATE quills.email_mailboxes m
      SET next_poll_at = ${leaseUntil}
      FROM (
        SELECT id FROM quills.email_mailboxes
        WHERE status IN ('active', 'degraded', 'stalled')
          AND next_poll_at IS NOT NULL
          AND next_poll_at <= ${now}
        ORDER BY next_poll_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${MAX_MAILBOXES_PER_WORKSPACE_PASS}
      ) due
      WHERE m.id = due.id
      RETURNING m.id::text AS id
    `),
  );
  let synced = 0;
  for (const row of claimed.rows) {
    const res = await runMailboxSyncForMailbox(
      workspaceId,
      fromUuid("mbx", row.id) as EmailMailboxId,
    );
    if (res.status === "synced") synced += 1;
  }
  await runMailboxHealthSweep(workspaceId, now);
  return synced;
}

/**
 * Isolated background drainer for `quills.mailbox_sync` (#301):
 * - Excluded from `DELIVERY` so mailbox polling never starves live chat/webhook/mail delivery.
 * - Uses `quills.runnable_mailbox_workspaces('')` with bounded concurrency = 4 workspaces.
 */
export async function runMailboxBackgroundDrain(): Promise<{
  workspaces: number;
  mailboxesSynced: number;
}> {
  let cursor = "";
  let workspaces = 0;
  let mailboxesSynced = 0;

  for (;;) {
    const ids = await listRunnableMailboxWorkspaces(cursor);
    if (ids.length === 0) break;

    for (let i = 0; i < ids.length; i += MAX_CONCURRENT_WORKSPACES) {
      const chunk = ids.slice(i, i + MAX_CONCURRENT_WORKSPACES);
      const counts = await Promise.all(
        chunk.map((wsId) => drainWorkspaceMailboxes(wsId).catch(() => 0)),
      );
      for (const n of counts) mailboxesSynced += n;
    }
    workspaces += ids.length;
    cursor = ids.at(-1)!;
    if (ids.length < 100) break;
  }

  return { workspaces, mailboxesSynced };
}
