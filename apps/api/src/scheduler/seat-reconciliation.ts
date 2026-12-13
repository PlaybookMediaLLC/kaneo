import { FREE_SEAT_ROLES } from "@kaneo/permissions";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { isBillingEnabled } from "../billing/config";
import { syncWorkspaceSeats } from "../billing/controllers/sync-seats";
import { SEAT_SYNC_STATUSES } from "../billing/subscription-state";
import db from "../database";
import { workspaceBillingTable, workspaceUserTable } from "../database/schema";
import { SEAT_RECONCILIATION_LEASE, withJobLease } from "./leader-lock";

const BATCH_SIZE = 100;

async function findDriftedWorkspaces() {
  const freeRolesSql = sql.join(
    FREE_SEAT_ROLES.map((role) => sql`${role}`),
    sql`, `,
  );
  const billableSeatCount = sql<number>`GREATEST(
    1,
    COUNT(*) FILTER (
      WHERE EXISTS (
        SELECT 1
        FROM unnest(string_to_array(${workspaceUserTable.role}, ',')) AS r(role_name)
        WHERE btrim(r.role_name) <> ''
          AND lower(btrim(r.role_name)) NOT IN (${freeRolesSql})
      )
    )
  )`;

  return db
    .select({ workspaceId: workspaceBillingTable.workspaceId })
    .from(workspaceBillingTable)
    .innerJoin(
      workspaceUserTable,
      eq(workspaceUserTable.workspaceId, workspaceBillingTable.workspaceId),
    )
    .where(
      and(
        eq(workspaceBillingTable.plan, "team"),
        inArray(workspaceBillingTable.status, [...SEAT_SYNC_STATUSES]),
        isNotNull(workspaceBillingTable.creemSubscriptionId),
        isNotNull(workspaceBillingTable.creemProductId),
      ),
    )
    .groupBy(workspaceBillingTable.workspaceId, workspaceBillingTable.seats)
    .having(sql`${billableSeatCount} <> ${workspaceBillingTable.seats}`)
    .limit(BATCH_SIZE);
}

export async function reconcileWorkspaceSeats(): Promise<{
  degraded: boolean;
}> {
  if (!isBillingEnabled()) {
    return { degraded: false };
  }

  return withJobLease(SEAT_RECONCILIATION_LEASE, runReconciliation, () => ({
    degraded: false,
  }));
}

async function runReconciliation(): Promise<{ degraded: boolean }> {
  let drifted: Awaited<ReturnType<typeof findDriftedWorkspaces>>;
  try {
    drifted = await findDriftedWorkspaces();
  } catch (error) {
    console.error("billing: seat reconciliation query failed", error);
    return { degraded: true };
  }

  if (drifted.length === 0) {
    return { degraded: false };
  }

  let repaired = 0;
  let degraded = false;
  for (const { workspaceId } of drifted) {
    try {
      await syncWorkspaceSeats(workspaceId);
      repaired += 1;
    } catch (error) {
      degraded = true;
      console.error(
        `billing: seat reconciliation failed for workspace ${workspaceId}`,
        error,
      );
    }
  }

  console.log(
    `billing: seat reconciliation resynced ${repaired}/${drifted.length} workspaces`,
  );
  return { degraded };
}
