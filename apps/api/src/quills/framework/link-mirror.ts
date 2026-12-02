import { sql } from "drizzle-orm";
import type { Database } from "../../database/quills/client";

/** Runs `work` with `quills.skip_link_mirror = '1'` local to the current transaction. */
export async function withLinkMirrorSuppressed<T>(
  db: Database,
  work: () => Promise<T>,
): Promise<T> {
  await db.execute(
    sql`SELECT set_config('quills.skip_link_mirror', '1', true)`,
  );
  let result: T;
  try {
    result = await work();
  } catch (err) {
    await db
      .execute(sql`SELECT set_config('quills.skip_link_mirror', '0', true)`)
      .catch(() => undefined);
    throw err;
  }
  await db.execute(
    sql`SELECT set_config('quills.skip_link_mirror', '0', true)`,
  );
  return result;
}

/** Suppresses legacy->work_item_link mirror triggers for the remainder of the transaction. */
export async function suppressLinkMirrorForTransaction(
  db: Database,
): Promise<void> {
  await db.execute(
    sql`SELECT set_config('quills.skip_link_mirror', '1', true)`,
  );
}
