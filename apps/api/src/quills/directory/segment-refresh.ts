// Route-module helper: framework/boundaries.test.ts applies the same import restrictions as ../framework/define-route.
import { toUuid } from "@kaneo/ids";
import { eq, sql } from "drizzle-orm";
import { segments } from "../../database/quills/schema/segments";
import { matchingSql, MAX_DYNAMIC_MEMBERS, type Db } from "./segment-rules";
import { nextRefresh } from "./segment-schedule";

export type DynamicRow = Pick<
  typeof segments.$inferSelect,
  "id" | "rules" | "evaluationSchedule"
>;
const errors = {
  invalid_rules: "The rules contain a condition that cannot be evaluated",
  too_large: `The rules match more than ${MAX_DYNAMIC_MEMBERS} people`,
  failed: "Could not refresh this segment. Try again later.",
};

// The caller locks the segment row first. Count and change the same bounded
// snapshot so a concurrent identify cannot sneak an extra row past the cap.
async function rebuild(db: Db, row: DynamicRow) {
  const match = matchingSql(row.rules);
  if (!match) return { status: "invalid_rules" } as const;
  const id = toUuid(row.id);
  const statement = sql`WITH matches AS MATERIALIZED (
    ${match} LIMIT ${MAX_DYNAMIC_MEMBERS + 1}
   ), size AS (SELECT count(*)::int AS members FROM matches),
   removed AS (
     DELETE FROM quills.user_segments m
     WHERE m.segment_id=${id}::uuid AND m.added_by='dynamic'
       AND (SELECT members FROM size)<=${MAX_DYNAMIC_MEMBERS}
       AND NOT EXISTS (SELECT 1 FROM matches WHERE id=m.principal_id)
     RETURNING 1
   ), added AS (
     INSERT INTO quills.user_segments (principal_id,segment_id,added_by)
     SELECT id,${id}::uuid,'dynamic' FROM matches WHERE (SELECT members FROM size)<=${MAX_DYNAMIC_MEMBERS}
     ON CONFLICT DO NOTHING RETURNING 1
   )
   SELECT members,(SELECT count(*)::int FROM added) AS added,(SELECT count(*)::int FROM removed) AS removed FROM size`;
  const result = await db.transaction((tx) =>
    tx.execute<{ members: number; added: number; removed: number }>(statement),
  );
  const counts = result.rows[0]!;
  if (counts.members > MAX_DYNAMIC_MEMBERS)
    return { status: "too_large" } as const;
  return { status: "ok", counts: { segmentId: row.id, ...counts } } as const;
}

export async function refreshLockedSegment(
  db: Db,
  row: DynamicRow,
  scheduled = false,
) {
  const result = await rebuild(db, row).catch((error: unknown) => {
    // The savepoint leaves this workspace transaction usable. Propagate
    // unexpected errors, including permission and transaction failures.
    const cause = error instanceof Error ? error.cause : undefined;
    if (
      !scheduled ||
      !(cause instanceof Error) ||
      !("code" in cause) ||
      !String(cause.code).startsWith("22")
    )
      throw error;
    return { status: "failed" } as const;
  });
  const failure = result.status === "ok" ? null : errors[result.status];
  await db
    .update(segments)
    .set({
      evaluationStatus: result.status,
      evaluationError: failure,
      lastEvaluatedAt: result.status === "ok" ? sql`now()` : undefined,
      lastMemberCount:
        result.status === "ok" ? result.counts.members : undefined,
      nextEvaluationAt: nextRefresh(row.evaluationSchedule),
      updatedAt: segments.updatedAt,
    })
    .where(eq(segments.id, row.id));
  return result.status === "ok"
    ? { counts: result.counts }
    : { error: errors[result.status] };
}
