import { and, eq, inArray, sql } from "drizzle-orm";
import { getDatabase } from "../../../database";
import {
  activityTable,
  billingAiCreditLedgerTable,
  columnTable,
  labelTable,
  projectTable,
  taskTable,
  timeEntryTable,
  workspaceBillingTable,
  workspaceTable,
} from "../../../database/schema";
import { DEFAULT_PROJECT_COLUMNS } from "../../../project/controllers/insert-project";
import {
  BILLING_CREDIT_LEDGER_SEEDS,
  SHOWCASE_BILLING_AI_REPLY_CREDITS,
  SHOWCASE_LABELS,
  SHOWCASE_PROJECTS,
  type ShowcaseProjectSpec,
  type ShowcaseTaskSpec,
} from "./kaneo-content";

type DbTx = Parameters<
  Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]
>[0];
type InsertedTask = { id: string; projectId: string; number: number | null };
type IndexedTaskSpec = {
  projectSlug: string;
  number: number;
  spec: ShowcaseTaskSpec;
};

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const LABEL_COLORS = new Map(SHOWCASE_LABELS.map((l) => [l.name, l.color]));

function buildTaskInsertRows(
  projects: Array<{ id: string; slug: string }>,
  columns: Array<{ id: string; projectId: string; slug: string }>,
  userId: string,
  nowMs: number,
) {
  const colByKey = new Map(
    columns.map((c) => [`${c.projectId}:${c.slug}`, c.id]),
  );
  const projectBySlug = new Map(projects.map((p) => [p.slug, p.id]));
  const taskSpecs: IndexedTaskSpec[] = [];
  const rows: Array<typeof taskTable.$inferInsert> = [];

  for (const projectSpec of SHOWCASE_PROJECTS) {
    const projectId = projectBySlug.get(projectSpec.slug);
    if (!projectId) continue;
    const positionByStatus = new Map<string, number>();

    for (const [index, spec] of projectSpec.tasks.entries()) {
      const number = index + 1;
      const position = positionByStatus.get(spec.status) ?? 0;
      positionByStatus.set(spec.status, position + 1);
      taskSpecs.push({ projectSlug: projectSpec.slug, number, spec });
      rows.push({
        projectId,
        number,
        position,
        userId: spec.assigned ? userId : null,
        title: spec.title,
        description: spec.description,
        status: spec.status,
        columnId: colByKey.get(`${projectId}:${spec.status}`) ?? null,
        priority: spec.priority,
        startDate:
          spec.startDaysFromNow !== undefined
            ? new Date(nowMs + spec.startDaysFromNow * DAY_MS)
            : null,
        dueDate:
          spec.dueDaysFromNow !== undefined
            ? new Date(nowMs + spec.dueDaysFromNow * DAY_MS)
            : null,
      });
    }
  }
  return { rows, taskSpecs };
}

function buildSingleTaskChildren(
  taskId: string,
  spec: ShowcaseTaskSpec,
  ctx: { workspaceId: string; userId: string; nowMs: number },
) {
  const labels: Array<typeof labelTable.$inferInsert> = spec.labels.map(
    (name) => ({
      name,
      color: LABEL_COLORS.get(name) ?? "#6366f1",
      taskId,
      workspaceId: ctx.workspaceId,
    }),
  );
  const activities: Array<typeof activityTable.$inferInsert> = [
    {
      taskId,
      type: "created",
      userId: ctx.userId,
      content: null,
      eventData: {},
      createdAt: new Date(ctx.nowMs - 14 * DAY_MS),
    },
    ...spec.comments.map((comment) => ({
      taskId,
      type: "comment",
      userId: ctx.userId,
      content: comment.content,
      eventData: null,
      createdAt: new Date(ctx.nowMs - comment.hoursAgo * HOUR_MS),
    })),
  ];
  const timeEntries: Array<typeof timeEntryTable.$inferInsert> =
    spec.timeEntries.map((entry) => {
      const duration = entry.durationMinutes * 60;
      const endTime = new Date(ctx.nowMs - entry.daysAgo * DAY_MS);
      const startTime = new Date(endTime.getTime() - duration * 1000);
      return {
        taskId,
        userId: ctx.userId,
        description: entry.description,
        startTime,
        endTime,
        duration,
        createdAt: startTime,
      };
    });
  return { labels, activities, timeEntries };
}

function buildTaskChildRows(
  insertedTasks: InsertedTask[],
  projectSlugById: Map<string, string>,
  taskSpecs: IndexedTaskSpec[],
  ctx: { workspaceId: string; userId: string; nowMs: number },
) {
  const specByKey = new Map(
    taskSpecs.map((item) => [`${item.projectSlug}:${item.number}`, item.spec]),
  );
  const taskLabels: Array<typeof labelTable.$inferInsert> = [];
  const activities: Array<typeof activityTable.$inferInsert> = [];
  const timeEntries: Array<typeof timeEntryTable.$inferInsert> = [];

  for (const task of insertedTasks) {
    const slug = projectSlugById.get(task.projectId);
    const spec =
      slug && task.number ? specByKey.get(`${slug}:${task.number}`) : undefined;
    if (!spec) continue;
    const child = buildSingleTaskChildren(task.id, spec, ctx);
    taskLabels.push(...child.labels);
    activities.push(...child.activities);
    timeEntries.push(...child.timeEntries);
  }
  return { taskLabels, activities, timeEntries };
}

async function insertProjectsAndColumns(
  tx: DbTx,
  workspaceId: string,
  missing: ShowcaseProjectSpec[],
) {
  const projects = await tx
    .insert(projectTable)
    .values(
      missing.map((project) => ({
        workspaceId,
        name: project.name,
        slug: project.slug,
        icon: project.icon,
        description: project.description,
        position: project.position,
        lastTaskNumber: project.tasks.length,
      })),
    )
    .returning({ id: projectTable.id, slug: projectTable.slug });

  const columns = await tx
    .insert(columnTable)
    .values(
      projects.flatMap((project) =>
        DEFAULT_PROJECT_COLUMNS.map((col) => ({
          projectId: project.id,
          name: col.name,
          slug: col.slug,
          position: col.position,
          isFinal: col.isFinal,
        })),
      ),
    )
    .returning({
      id: columnTable.id,
      projectId: columnTable.projectId,
      slug: columnTable.slug,
    });

  return { projects, columns };
}

async function seedMissingProjects(
  tx: DbTx,
  missing: ShowcaseProjectSpec[],
  ctx: { workspaceId: string; userId: string; nowMs: number },
) {
  if (missing.length === 0) {
    return {
      projects: 0,
      columns: 0,
      tasks: 0,
      taskLabels: 0,
      comments: 0,
      timeEntries: 0,
    };
  }

  const { projects, columns } = await insertProjectsAndColumns(
    tx,
    ctx.workspaceId,
    missing,
  );
  const { rows: taskRows, taskSpecs } = buildTaskInsertRows(
    projects,
    columns,
    ctx.userId,
    ctx.nowMs,
  );
  const insertedTasks = await tx.insert(taskTable).values(taskRows).returning({
    id: taskTable.id,
    projectId: taskTable.projectId,
    number: taskTable.number,
  });

  const slugById = new Map(projects.map((p) => [p.id, p.slug]));
  const { taskLabels, activities, timeEntries } = buildTaskChildRows(
    insertedTasks,
    slugById,
    taskSpecs,
    ctx,
  );

  if (taskLabels.length > 0) {
    await tx
      .insert(labelTable)
      .values(taskLabels)
      .onConflictDoNothing({ target: [labelTable.taskId, labelTable.name] });
  }
  if (activities.length > 0) await tx.insert(activityTable).values(activities);
  if (timeEntries.length > 0)
    await tx.insert(timeEntryTable).values(timeEntries);

  return {
    projects: projects.length,
    columns: columns.length,
    tasks: insertedTasks.length,
    taskLabels: taskLabels.length,
    comments: activities.filter((a) => a.type === "comment").length,
    timeEntries: timeEntries.length,
  };
}

function buildDemoBillingFields(workspaceId: string, nowMs: number) {
  return {
    foundingFree: false,
    plan: "growth",
    billingInterval: "monthly",
    status: "active",
    seats: 8,
    aiReplyCredits: SHOWCASE_BILLING_AI_REPLY_CREDITS,
    creemCustomerId: "cus_demo_albus_portal",
    creemSubscriptionId: `sub_demo_${workspaceId}`,
    currentPeriodEnd: new Date(nowMs + 22 * DAY_MS),
  };
}

async function seedBillingAiCredits(
  tx: DbTx,
  workspaceId: string,
  nowMs: number,
) {
  const [existing] = await tx
    .select({
      id: workspaceBillingTable.id,
      aiReplyCredits: workspaceBillingTable.aiReplyCredits,
      plan: workspaceBillingTable.plan,
    })
    .from(workspaceBillingTable)
    .where(eq(workspaceBillingTable.workspaceId, workspaceId))
    .limit(1);

  const fields = buildDemoBillingFields(workspaceId, nowMs);
  if (!existing) {
    await tx
      .insert(workspaceBillingTable)
      .values({ workspaceId, ...fields })
      .onConflictDoNothing({ target: workspaceBillingTable.workspaceId });
  } else if (existing.aiReplyCredits === 0 && existing.plan === null) {
    await tx
      .update(workspaceBillingTable)
      .set(fields)
      .where(eq(workspaceBillingTable.id, existing.id));
  }

  const insertedLedger = await tx
    .insert(billingAiCreditLedgerTable)
    .values(
      BILLING_CREDIT_LEDGER_SEEDS.map((entry) => ({
        workspaceId,
        delta: entry.delta,
        reason: entry.reason,
        externalEventId: `seed:${workspaceId}:ai-credits:${entry.key}`,
        createdAt: new Date(nowMs - entry.daysAgo * DAY_MS),
      })),
    )
    .onConflictDoNothing({ target: billingAiCreditLedgerTable.externalEventId })
    .returning({ id: billingAiCreditLedgerTable.id });

  return insertedLedger.length;
}

async function seedWorkspaceLabels(tx: DbTx, workspaceId: string) {
  const workspaceLabels = await tx
    .insert(labelTable)
    .values(
      SHOWCASE_LABELS.map((label) => ({
        name: label.name,
        color: label.color,
        taskId: null,
        workspaceId,
      })),
    )
    .onConflictDoNothing({
      target: [labelTable.workspaceId, labelTable.name],
      where: sql`${labelTable.taskId} is null`,
    })
    .returning({ id: labelTable.id });
  return workspaceLabels.length;
}

/** Seeds realistic workspace projects, columns, labels, tasks, comments, time entries, and billing AI credits. */
export async function seedShowcaseKaneo(
  workspaceId: string,
  userId: string,
): Promise<Record<string, number>> {
  if (
    workspaceId !== "quills_portal_demo" ||
    userId !== "quills_portal_demo_user"
  ) {
    throw new Error("Workspace showcase requires the owned demo workspace");
  }
  const ctx = { workspaceId, userId, nowMs: Date.now() };
  return getDatabase().transaction(async (tx) => {
    // Serialize concurrent first-run seeds before checking existing project slugs.
    await tx
      .select({ id: workspaceTable.id })
      .from(workspaceTable)
      .where(eq(workspaceTable.id, workspaceId))
      .for("update");
    const slugs = SHOWCASE_PROJECTS.map((project) => project.slug);
    const existing = await tx
      .select({ slug: projectTable.slug })
      .from(projectTable)
      .where(
        and(
          eq(projectTable.workspaceId, workspaceId),
          inArray(projectTable.slug, slugs),
        ),
      );
    const existingSlugs = new Set(existing.map((row) => row.slug));
    const missing = SHOWCASE_PROJECTS.filter(
      (project) => !existingSlugs.has(project.slug),
    );

    const workspaceLabelCount = await seedWorkspaceLabels(tx, workspaceId);
    const counts = await seedMissingProjects(tx, missing, ctx);
    const billingCreditEntries = await seedBillingAiCredits(
      tx,
      workspaceId,
      ctx.nowMs,
    );
    return {
      projects: counts.projects,
      columns: counts.columns,
      tasks: counts.tasks,
      labels: workspaceLabelCount + counts.taskLabels,
      comments: counts.comments,
      timeEntries: counts.timeEntries,
      billingCreditEntries,
    };
  });
}
