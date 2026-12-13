import { and, count, ne, sql } from "drizzle-orm";
import { schema } from "../database";
import type { DbOrTx } from "../project-access/db-or-tx";
import { instanceAdminRoleSql } from "./instance-admin-role";
import { notBannedCondition } from "./user-ban";

/**
 * Whether an active (unbanned) admin would remain after one loses the role or is
 * deactivated/removed. Call inside the transaction that applies the mutation:
 * the advisory lock serializes removals across API instances so two admins
 * cannot remove or deactivate each other concurrently.
 */
export async function hasOtherInstanceAdmin(
  tx: DbOrTx,
  excludeUserId?: string,
) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(2026, 1732)`);
  const conditions = [
    instanceAdminRoleSql(schema.userTable.role),
    notBannedCondition(),
  ];
  if (excludeUserId) {
    conditions.push(ne(schema.userTable.id, excludeUserId));
  }
  const [admins] = await tx
    .select({ value: count() })
    .from(schema.userTable)
    .where(and(...conditions));
  return excludeUserId ? (admins?.value ?? 0) > 0 : (admins?.value ?? 0) > 1;
}
