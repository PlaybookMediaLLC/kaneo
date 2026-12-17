import { and, asc, eq, isNull, lte, sql } from "drizzle-orm";
import { segments } from "../../../database/quills/schema/segments";
import { recordQuillsChange } from "../../events";
import {
  type DynamicRow,
  refreshLockedSegment,
} from "../../directory/segment-refresh";
import type { Database as Db } from "../../../database/quills/client";

async function runDueSegment(db: Db, row: DynamicRow) {
  const { counts } = await refreshLockedSegment(db, row, true);
  if (!counts || (!counts.added && !counts.removed)) return;
  await recordQuillsChange(db, null, {
    type: "segment.evaluated",
    entityType: "segment",
    entityId: row.id,
    payload: {
      added: String(counts.added),
      removed: String(counts.removed),
      source: "schedule",
    },
  });
}

export async function evaluateDueSegments(db: Db) {
  const rows = await db
    .select({
      id: segments.id,
      rules: segments.rules,
      evaluationSchedule: segments.evaluationSchedule,
    })
    .from(segments)
    .where(
      and(
        eq(segments.type, "dynamic"),
        isNull(segments.deletedAt),
        lte(segments.nextEvaluationAt, sql`now()`),
      ),
    )
    .orderBy(asc(segments.nextEvaluationAt), asc(segments.id))
    .limit(3)
    .for("update", { skipLocked: true });
  for (const row of rows) await runDueSegment(db, row);
}
