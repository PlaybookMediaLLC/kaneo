import { fromUuid, isTypeId, toUuid } from "@kaneo/ids";
import { and, asc, eq, gte, isNull, sql, type SQL } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { principal } from "../../../database/quills/schema/auth";
import { segments } from "../../../database/quills/schema/segments";
import {
  matchingSql,
  MAX_DYNAMIC_MEMBERS,
} from "../../directory/segment-rules";
import { recordQuillsChanges, type QuillsChange } from "../../events";
import type { DeliveryEvent } from "../fanout";

const changes = new Set([
  "user.created",
  "user.identified",
  "user.updated",
  "user.lead_merged",
  "user.company_set",
  "user.company_removed",
]);
const MAX_PEOPLE = 500;
const MAX_SEGMENTS = 100;
const MAX_EVENTS = 20;
const BATCH_SIZE = 10;
type Candidate = Pick<typeof segments.$inferSelect, "id" | "rules">;
type Delta = {
  segment_id: string;
  principal_id: string;
  kind: "added" | "removed";
};
const live = and(
  eq(segments.type, "dynamic"),
  isNull(segments.deletedAt),
  sql`${segments.evaluationStatus} IS DISTINCT FROM 'invalid_rules'`,
);
// A deferred refresh must never re-enable a disabled periodic schedule.
const scheduled = sql`${segments.evaluationSchedule}->'enabled' IS DISTINCT FROM 'false'::jsonb`;
const companyDependent = sql`jsonb_path_exists(${segments.rules}, '$.conditions[*] ? (@.attribute starts with "company_")')`;

async function people(db: Database, event: DeliveryEvent) {
  if (
    changes.has(event.type) &&
    event.entityType === "principal" &&
    isTypeId(event.entityId, "principal")
  )
    return [toUuid(event.entityId)];
  if (
    event.type !== "company.updated" ||
    event.entityType !== "company" ||
    !isTypeId(event.entityId, "company")
  )
    return [];
  const rows = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.companyId, event.entityId))
    .limit(MAX_PEOPLE + 1);
  return rows.map((row) => toUuid(row.id));
}

function due(db: Database, condition: SQL) {
  return db
    .update(segments)
    .set({ nextEvaluationAt: sql`now()`, updatedAt: segments.updatedAt })
    .where(
      and(
        live,
        scheduled,
        condition,
        sql`(${segments.nextEvaluationAt} IS NULL OR ${segments.nextEvaluationAt}>now())`,
      ),
    );
}

// Lock the same rows as the manual and scheduled paths. Each batch checks all
// affected people in one statement, bounded even for a 500-person company.
async function updateBatch(db: Database, rows: Candidate[], ids: string[]) {
  const segmentIds: string[] = [];
  const checks = rows.flatMap((row) => {
    const match = matchingSql(row.rules);
    if (!match) return [];
    segmentIds.push(toUuid(row.id));
    return [
      sql`SELECT ${toUuid(row.id)}::uuid AS segment_id,m.id AS principal_id
 FROM (${match}) m WHERE m.id=ANY(${sql.param(ids)}::uuid[])`,
    ];
  });
  if (!checks.length) return [];

  const result = await db.execute<Delta>(sql`WITH matches AS MATERIALIZED (
 ${sql.join(checks, sql` UNION ALL `)}
 ), joining AS MATERIALIZED (
 SELECT m.* FROM matches m WHERE NOT EXISTS (
 SELECT 1 FROM quills.user_segments s WHERE s.segment_id=m.segment_id AND s.principal_id=m.principal_id)
 ), overflow AS (
 SELECT j.segment_id FROM joining j GROUP BY j.segment_id
 HAVING count(*)+(SELECT count(*) FROM quills.user_segments s WHERE s.segment_id=j.segment_id)>${MAX_DYNAMIC_MEMBERS}
 ), defer AS (
 UPDATE quills.segments SET next_evaluation_at=now() WHERE id IN (SELECT segment_id FROM overflow) AND ${scheduled}
 ), added AS (
 INSERT INTO quills.user_segments (segment_id,principal_id,added_by)
 SELECT segment_id,principal_id,'dynamic' FROM joining WHERE segment_id NOT IN (SELECT segment_id FROM overflow)
 ON CONFLICT DO NOTHING RETURNING segment_id,principal_id
 ), removed AS (
 DELETE FROM quills.user_segments s WHERE s.added_by='dynamic'
 AND s.segment_id=ANY(${sql.param(segmentIds)}::uuid[]) AND s.principal_id=ANY(${sql.param(ids)}::uuid[])
 AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.segment_id=s.segment_id AND m.principal_id=s.principal_id)
 AND s.segment_id NOT IN (SELECT segment_id FROM overflow)
 RETURNING segment_id,principal_id
 )
 SELECT *, 'added' AS kind FROM added UNION ALL SELECT *, 'removed' AS kind FROM removed`);
  return result.rows;
}

function membershipEvents(workspaceId: string, diff: Delta[]): QuillsChange[] {
  if (diff.length > MAX_EVENTS) {
    const added = diff.filter((row) => row.kind === "added").length;
    return [
      {
        type: "segment.evaluated",
        entityType: "workspace",
        entityId: workspaceId,
        payload: {
          source: "incremental",
          added: String(added),
          removed: String(diff.length - added),
        },
      },
    ];
  }
  return diff.map((row) => ({
    type:
      row.kind === "added"
        ? "segment.members_added"
        : "segment.members_removed",
    entityType: "segment",
    entityId: fromUuid("segment", row.segment_id),
    payload: {
      [row.kind]: "1",
      principalId: fromUuid("principal", row.principal_id),
      addedBy: "dynamic",
    },
  }));
}

export async function refreshPersonSegments(
  db: Database,
  event: DeliveryEvent,
) {
  const ids = await people(db, event);
  if (!ids.length) return;
  if (ids.length > MAX_PEOPLE) {
    await due(db, companyDependent);
    return;
  }
  const company =
    event.type === "company.updated" ? companyDependent : undefined;
  const rows = await db
    .select({
      id: segments.id,
      workspaceId: segments.workspaceId,
      rules: segments.rules,
    })
    .from(segments)
    .where(and(live, company))
    .orderBy(asc(segments.id))
    .limit(MAX_SEGMENTS + 1)
    .for("update");
  if (!rows.length) return;
  if (rows.length > MAX_SEGMENTS)
    await due(db, and(gte(segments.id, rows[MAX_SEGMENTS]!.id), company)!);
  const current = rows.slice(0, MAX_SEGMENTS);
  const diff: Delta[] = [];
  for (let index = 0; index < current.length; index += BATCH_SIZE) {
    diff.push(
      ...(await updateBatch(db, current.slice(index, index + BATCH_SIZE), ids)),
    );
  }
  if (diff.length)
    await recordQuillsChanges(
      db,
      null,
      membershipEvents(rows[0]!.workspaceId, diff),
    );
}
