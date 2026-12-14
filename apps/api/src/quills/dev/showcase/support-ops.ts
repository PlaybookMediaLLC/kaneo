import { createId, ensureTypeId } from "@kaneo/ids";
import { desc, eq, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import {
  conversations,
  conversationTags,
} from "../../../database/quills/schema/conversation";
import { macros } from "../../../database/quills/schema/macros";
import { officeHoursSchedules } from "../../../database/quills/schema/office-hours";
import { slaEvents, slaPolicies } from "../../../database/quills/schema/sla";
import { teamMembers, teams } from "../../../database/quills/schema/teams";
import {
  workflowRunEvents,
  workflowRuns,
  workflows,
  workflowVersions,
} from "../../../database/quills/schema/workflows";
import {
  BUSINESS_HOURS_INTERVALS,
  DEMO_TAGS,
  DEMO_TEAMS,
  SLA_POLICY_SEEDS,
} from "./support-ops-content";
import { seedHelpCenterDepth } from "./support-ops-help";
import { seedStatusPageDepth } from "./support-ops-status";
import {
  buildMacroSeeds,
  buildWorkflowSeeds,
  type OpsRefs,
  type WorkflowSeed,
} from "./support-ops-workflows-data";

type ConvRef = {
  id: typeof conversations.$inferSelect.id;
  visitorPrincipalId: QuillsActor["principalId"];
};
const HOUR = 3_600_000;

async function ensureTeamsAndTags(
  db: Database,
  actor: QuillsActor,
): Promise<OpsRefs> {
  const existingTeams = await db
    .select({ id: teams.id, name: teams.name, isDefault: teams.isDefault })
    .from(teams)
    .where(isNull(teams.deletedAt));
  const teamByName = new Map(existingTeams.map((t) => [t.name, t.id]));
  const hasDefault = existingTeams.some((t) => t.isDefault);
  const missingTeams = DEMO_TEAMS.filter((t) => !teamByName.has(t.name)).map(
    (t) => ({
      ...t,
      isDefault: t.isDefault && !hasDefault,
    }),
  );
  if (missingTeams.length) {
    const inserted = await db
      .insert(teams)
      .values(missingTeams)
      .returning({ id: teams.id, name: teams.name });
    for (const row of inserted) teamByName.set(row.name, row.id);
    await db
      .insert(teamMembers)
      .values(
        inserted.map((row) => ({
          teamId: row.id,
          principalId: actor.principalId,
        })),
      )
      .onConflictDoNothing();
  }

  const existingTags = await db
    .select({ id: conversationTags.id, name: conversationTags.name })
    .from(conversationTags)
    .where(isNull(conversationTags.deletedAt));
  const tagByName = new Map(existingTags.map((t) => [t.name, t.id]));
  const missingTags = DEMO_TAGS.filter((t) => !tagByName.has(t.name));
  if (missingTags.length) {
    const inserted = await db
      .insert(conversationTags)
      .values(missingTags)
      .onConflictDoNothing()
      .returning({ id: conversationTags.id, name: conversationTags.name });
    for (const row of inserted) tagByName.set(row.name, row.id);
  }
  return {
    actorPrincipalId: actor.principalId,
    billingTeamId: teamByName.get("Billing & Finance") ?? existingTeams[0]!.id,
    platformTeamId:
      teamByName.get("Platform Engineering") ?? existingTeams[0]!.id,
    tags: Object.fromEntries(tagByName.entries()),
  };
}

async function seedMacros(db: Database, actor: QuillsActor, refs: OpsRefs) {
  const existing = await db
    .select({ name: macros.name })
    .from(macros)
    .where(isNull(macros.deletedAt));
  const existingNames = new Set(existing.map((m) => m.name));
  const toInsert = buildMacroSeeds(refs).filter(
    (m) => !existingNames.has(m.name),
  );
  if (toInsert.length) {
    await db.insert(macros).values(
      toInsert.map((m) => ({
        name: m.name,
        body: m.body,
        scope: m.scope,
        actions: m.actions,
        createdByPrincipalId: actor.principalId,
      })),
    );
  }
  return toInsert.length;
}

async function ensureOfficeHoursSchedule(db: Database) {
  const [existing] = await db
    .select({ id: officeHoursSchedules.id })
    .from(officeHoursSchedules)
    .where(eq(officeHoursSchedules.isDefault, true))
    .limit(1);
  if (existing) return existing.id;
  const [created] = await db
    .insert(officeHoursSchedules)
    .values({
      name: "Global Business Hours",
      timezone: "UTC",
      intervals: BUSINESS_HOURS_INTERVALS,
      holidays: [
        { date: "2026-12-25", name: "Winter Holiday", recurringAnnual: true },
      ],
      isDefault: true,
    })
    .returning({ id: officeHoursSchedules.id });
  return created!.id;
}

async function updateDefaultSlaSettings(
  db: Database,
  standardPolicyId: string,
) {
  const [row] = await db
    .select({ id: settings.id, metadata: settings.metadata })
    .from(settings)
    .limit(1);
  if (!row) return;
  let meta: Record<string, unknown> = {};
  if (row.metadata) {
    try {
      const parsed: unknown = JSON.parse(row.metadata);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        meta = parsed as Record<string, unknown>;
      }
    } catch {
      meta = {};
    }
  }
  meta.defaultSlaPolicy = { policyId: standardPolicyId };
  meta.officeHours = { enabled: true };
  await db
    .update(settings)
    .set({ metadata: JSON.stringify(meta) })
    .where(eq(settings.id, row.id));
}

async function seedSlaEventHistory(
  db: Database,
  convIds: Array<typeof conversations.$inferSelect.id>,
  enterpriseId: typeof slaPolicies.$inferSelect.id | undefined,
  standardId: typeof slaPolicies.$inferSelect.id | undefined,
) {
  if (
    (await db.$count(slaEvents)) > 0 ||
    convIds.length < 2 ||
    !enterpriseId ||
    !standardId
  ) {
    return 0;
  }
  const now = Date.now();
  const rows = [
    {
      conversationId: convIds[0]!,
      policyId: enterpriseId,
      kind: "applied",
      meta: { source: "workflow" },
      at: new Date(now - 6 * HOUR),
    },
    {
      conversationId: convIds[0]!,
      policyId: enterpriseId,
      kind: "first_response_met",
      meta: { elapsedSecs: 420 },
      at: new Date(now - 5 * HOUR),
    },
    {
      conversationId: convIds[1]!,
      policyId: standardId,
      kind: "applied",
      meta: { source: "default" },
      at: new Date(now - 4 * HOUR),
    },
    {
      conversationId: convIds[1]!,
      policyId: standardId,
      kind: "approaching_breach",
      meta: { clock: "next_response" },
      at: new Date(now - 1 * HOUR),
    },
  ];
  await db.insert(slaEvents).values(rows);
  return rows.length;
}

async function seedSlaPoliciesAndEvents(
  db: Database,
  convIds: Array<typeof conversations.$inferSelect.id>,
) {
  const scheduleId = await ensureOfficeHoursSchedule(db);
  const existing = await db
    .select({ id: slaPolicies.id, name: slaPolicies.name })
    .from(slaPolicies)
    .where(isNull(slaPolicies.deletedAt));
  const policyByName = new Map(existing.map((p) => [p.name, p.id]));
  const missing = SLA_POLICY_SEEDS.filter((p) => !policyByName.has(p.name));
  if (missing.length) {
    const inserted = await db
      .insert(slaPolicies)
      .values(
        missing.map((p) => ({
          name: p.name,
          firstResponseTargetSecs: p.firstResponseTargetSecs,
          nextResponseTargetSecs: p.nextResponseTargetSecs,
          timeToCloseTargetSecs: p.timeToCloseTargetSecs,
          timeToResolveTargetSecs: p.timeToResolveTargetSecs,
          pauseOnSnooze: p.pauseOnSnooze,
          pauseOnPending: p.pauseOnPending,
          officeHoursScheduleId: p.useOfficeHours ? scheduleId : null,
        })),
      )
      .returning({ id: slaPolicies.id, name: slaPolicies.name });
    for (const row of inserted) policyByName.set(row.name, row.id);
  }
  const standardId = policyByName.get("Business Standard");
  if (standardId) await updateDefaultSlaSettings(db, standardId);
  const seededEvents = await seedSlaEventHistory(
    db,
    convIds,
    policyByName.get("Enterprise P1 Critical"),
    standardId,
  );
  return { slaPolicies: missing.length, slaEvents: seededEvents };
}

function buildWorkflowRunRows(
  inserted: Array<typeof workflows.$inferSelect>,
  seeds: WorkflowSeed[],
  convRows: ConvRef[],
  now: number,
) {
  const runRows: Array<typeof workflowRuns.$inferInsert> = [];
  const eventRows: Array<typeof workflowRunEvents.$inferInsert> = [];
  for (const [wIdx, row] of inserted.entries()) {
    const seed = seeds[wIdx]!;
    for (let runIdx = 0; runIdx < Math.min(2, convRows.length); runIdx += 1) {
      const conv = convRows[(wIdx * 2 + runIdx) % convRows.length]!;
      const runId = createId("workflow_run");
      const startedAt = new Date(now - (wIdx * 8 + runIdx * 3 + 2) * HOUR);
      const interrupted = wIdx === 2 && runIdx === 1;
      runRows.push({
        id: runId,
        workflowId: row.id,
        conversationId: conv.id,
        subjectPrincipalId: conv.visitorPrincipalId,
        state: interrupted ? "interrupted" : "done",
        customerFacing: false,
        cursor: { step: "done" },
        graph: row.graph,
        startedAt,
        endedAt: new Date(startedAt.getTime() + 1400),
      });
      const kinds = interrupted
        ? ["started", "halted"]
        : ["started", ...seed.runActions, "completed"];
      for (const [kIdx, kind] of kinds.entries()) {
        eventRows.push({
          runId,
          workflowId: row.id,
          subjectPrincipalId: conv.visitorPrincipalId,
          kind,
          at: new Date(startedAt.getTime() + kIdx * 250),
        });
      }
    }
  }
  return { runRows, eventRows };
}

async function seedWorkflowsAndRuns(
  db: Database,
  actor: QuillsActor,
  refs: OpsRefs,
  convRows: ConvRef[],
) {
  const existing = await db
    .select({ name: workflows.name })
    .from(workflows)
    .where(isNull(workflows.deletedAt));
  const existingNames = new Set(existing.map((w) => w.name));
  const seeds = buildWorkflowSeeds(refs).filter(
    (w) => !existingNames.has(w.name),
  );
  if (!seeds.length) return { workflows: 0, workflowRuns: 0 };

  const inserted = await db
    .insert(workflows)
    .values(
      seeds.map((w) => ({
        name: w.name,
        class: "background" as const,
        status: w.status,
        sortOrder: w.sortOrder,
        triggerType: w.triggerType,
        triggerSettings: {},
        graph: w.graph,
        createdBy: actor.principalId,
      })),
    )
    .returning();

  await db.insert(workflowVersions).values(
    inserted.map((row) => ({
      workflowId: row.id,
      name: row.name,
      triggerType: row.triggerType,
      triggerSettings: row.triggerSettings,
      graph: row.graph,
      createdBy: actor.principalId,
    })),
  );

  const { runRows, eventRows } = buildWorkflowRunRows(
    inserted,
    seeds,
    convRows,
    Date.now(),
  );
  if (runRows.length) await db.insert(workflowRuns).values(runRows);
  if (eventRows.length) await db.insert(workflowRunEvents).values(eventRows);
  return { workflows: inserted.length, workflowRuns: runRows.length };
}

export async function seedShowcaseSupportOps(
  db: Database,
  actor: QuillsActor,
  customers: string[],
): Promise<Record<string, number>> {
  const customerIds = customers.map((id) => ensureTypeId(id, "principal"));
  const refs = await ensureTeamsAndTags(db, actor);
  const convRows = await db
    .select({
      id: conversations.id,
      visitorPrincipalId: conversations.visitorPrincipalId,
    })
    .from(conversations)
    .orderBy(desc(conversations.lastMessageAt))
    .limit(10);
  const macrosCount = await seedMacros(db, actor, refs);
  const slaCounts = await seedSlaPoliciesAndEvents(
    db,
    convRows.map((c) => c.id),
  );
  const workflowCounts = await seedWorkflowsAndRuns(db, actor, refs, convRows);
  const helpCounts = await seedHelpCenterDepth(db, actor, customerIds);
  const statusCounts = await seedStatusPageDepth(db, actor);
  return {
    macros: macrosCount,
    ...slaCounts,
    ...workflowCounts,
    ...helpCounts,
    ...statusCounts,
  };
}
