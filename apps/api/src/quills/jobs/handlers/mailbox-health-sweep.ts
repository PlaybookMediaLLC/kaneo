import { and, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import {
  type Database,
  withQuillsSystemWorkspace,
} from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import { recordQuillsChange } from "../../events";
import { computeOfficeHoursStatus } from "../../support/office-hours-calc";

export interface MailboxHealthSweepResult {
  stalledCount: number;
  noInboundAlertCount: number;
}

async function sweepStalledMailboxes(tx: Database, now: Date): Promise<number> {
  const stalledRows = await tx
    .select({
      id: emailMailboxes.id,
      accountKind: emailMailboxes.accountKind,
    })
    .from(emailMailboxes)
    .where(
      and(
        inArray(emailMailboxes.status, ["active", "degraded"]),
        isNotNull(emailMailboxes.syncStallAt),
        lte(emailMailboxes.syncStallAt, now),
        isNull(emailMailboxes.syncStallAlertedAt),
      ),
    )
    .limit(100);

  if (stalledRows.length === 0) return 0;

  await tx
    .update(emailMailboxes)
    .set({ status: "stalled", syncStallAlertedAt: now, updatedAt: now })
    .where(
      inArray(
        emailMailboxes.id,
        stalledRows.map((r) => r.id),
      ),
    );
  for (const row of stalledRows) {
    await recordQuillsChange(tx, null, {
      type: "mailbox.sync_stalled",
      entityType: "email_mailbox",
      entityId: row.id,
      payload: { mailboxId: row.id, accountKind: row.accountKind },
      ...(row.accountKind === "private" ? { context: { private: true } } : {}),
    });
  }
  return stalledRows.length;
}

async function isWithinWorkspaceOfficeHours(
  tx: Database,
  now: Date,
): Promise<boolean> {
  const [ws] = await tx
    .select({ metadata: settings.metadata })
    .from(settings)
    .limit(1);
  const officeHours = (ws?.metadata as { officeHours?: unknown } | null)
    ?.officeHours;
  return officeHours
    ? computeOfficeHoursStatus(officeHours, now).withinOfficeHours
    : true;
}

async function sweepNoInboundAlerts(tx: Database, now: Date): Promise<number> {
  const candidates = await tx
    .select({
      id: emailMailboxes.id,
      accountKind: emailMailboxes.accountKind,
      respectOfficeHours: emailMailboxes.noInboundRespectOfficeHours,
    })
    .from(emailMailboxes)
    .where(
      and(
        inArray(emailMailboxes.status, ["active", "degraded"]),
        isNotNull(emailMailboxes.noInboundAlertMinutes),
        isNotNull(emailMailboxes.noInboundAlertAt),
        lte(emailMailboxes.noInboundAlertAt, now),
        isNull(emailMailboxes.noInboundAlertedAt),
      ),
    )
    .limit(100);

  const inHours = candidates.some((c) => c.respectOfficeHours)
    ? await isWithinWorkspaceOfficeHours(tx, now)
    : true;
  const deferred = candidates.filter((c) => c.respectOfficeHours && !inHours);
  if (deferred.length > 0) {
    const deferUntil = new Date(now.getTime() + 15 * 60_000);
    await tx
      .update(emailMailboxes)
      .set({ noInboundAlertAt: deferUntil, updatedAt: now })
      .where(
        inArray(
          emailMailboxes.id,
          deferred.map((r) => r.id),
        ),
      );
  }

  const due = candidates.filter((c) => !c.respectOfficeHours || inHours);
  if (due.length === 0) return 0;

  await tx
    .update(emailMailboxes)
    .set({ noInboundAlertedAt: now, updatedAt: now })
    .where(
      inArray(
        emailMailboxes.id,
        due.map((r) => r.id),
      ),
    );
  for (const row of due) {
    await recordQuillsChange(tx, null, {
      type: "mailbox.no_inbound_alert",
      entityType: "email_mailbox",
      entityId: row.id,
      payload: { mailboxId: row.id, accountKind: row.accountKind },
      ...(row.accountKind === "private" ? { context: { private: true } } : {}),
    });
  }
  return due.length;
}

/**
 * Split Sync-Stall & Opt-In No-Inbound Silence Sweep (#301 / OpenDesk ~24h stall):
 * - Marks mailboxes with overdue `sync_stall_at` as `stalled` and emits ONE throttled alert.
 * - Emits opt-in `no_inbound` silence alerts (including when `last_inbound_at IS NULL`)
 *   respecting workspace office hours without falsely marking healthy sync as `stalled`.
 */
export async function runMailboxHealthSweep(
  workspaceId: string,
  now = new Date(),
): Promise<MailboxHealthSweepResult> {
  return withQuillsSystemWorkspace(workspaceId, async (tx) => {
    const stalledCount = await sweepStalledMailboxes(tx, now);
    const noInboundAlertCount = await sweepNoInboundAlerts(tx, now);
    return { stalledCount, noInboundAlertCount };
  });
}
