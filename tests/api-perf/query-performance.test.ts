import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vite-plus/test";
import db, { getDatabasePool, schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "../api-integration/helpers/auth";
import { resetTestDatabase } from "../api-integration/helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "../api-integration/helpers/fixtures";
import {
  countPoolQueries,
  explainQuery,
  loadGuardrailBudgets,
  writeGuardrailReport,
} from "./helpers/perf-utils";

const REQUIRED_PUBLIC_INDEXES = [
  "project_workspaceId_position_idx",
  "column_projectId_idx",
  "task_projectId_idx",
  "task_assigneeId_idx",
  "task_dueDate_idx",
  "task_columnId_idx",
  "activity_task_id_idx",
  "activity_createdAt_idx",
  "label_task_id_idx",
  "label_workspace_id_idx",
  "external_link_taskId_idx",
  "notification_userId_idx",
  "task_relation_source_idx",
  "task_relation_target_idx",
  "workspace_member_workspaceId_idx",
  "workspace_member_userId_idx",
  "admin_audit_log_workspace_created_idx",
  "admin_audit_log_source_event_unique",
];

type SeededScaleState = {
  user: typeof schema.userTable.$inferSelect;
  workspaceId: string;
  userId: string;
  targetProjectId: string;
  targetProjectSlug: string;
  sampleTaskIds: string[];
  app: ReturnType<typeof createApp>["app"];
};

let state: SeededScaleState;
const budgets = loadGuardrailBudgets();
const explainReport: Record<string, unknown> = {};
const queryCountReport: Record<string, unknown> = {};

async function seedScaleDataset(): Promise<SeededScaleState> {
  await resetTestDatabase();
  const primary = await createWorkspaceMember({
    userName: "Perf Primary",
    workspaceName: "Perf Workspace A",
    role: "owner",
  });
  const secondary = await createWorkspaceMember({
    userName: "Perf Secondary",
    workspaceName: "Perf Workspace B",
    role: "owner",
  });

  const primaryProjects: Array<{ id: string; slug: string }> = [];
  for (let idx = 0; idx < 6; idx += 1) {
    const { project } = await createProjectFixture({
      workspaceId: primary.workspace.id,
      name: `Perf Project ${idx}`,
      slug: `PRF${idx}`,
    });
    primaryProjects.push({ id: project.id, slug: project.slug });
  }
  const { project: noiseProject } = await createProjectFixture({
    workspaceId: secondary.workspace.id,
    name: "Noise Workspace Project",
    slug: "NOISE",
  });

  const allProjects = [
    ...primaryProjects,
    { id: noiseProject.id, slug: noiseProject.slug },
  ];
  const statuses = ["to-do", "in-progress", "in-review", "done", "planned"];
  const priorities = ["low", "medium", "high", "urgent"];
  const targetTaskIds: string[] = [];

  for (let pIdx = 0; pIdx < allProjects.length; pIdx += 1) {
    const project = allProjects[pIdx];
    const count = pIdx === 0 ? 400 : 300;
    const rows = Array.from({ length: count }, (_, tIdx) => {
      const id = `perf-task-${pIdx}-${String(tIdx).padStart(4, "0")}`;
      if (pIdx === 0 && tIdx < 50) targetTaskIds.push(id);
      return {
        id,
        projectId: project.id,
        title: `Performance benchmark task ${pIdx}-${tIdx} invoice sync`,
        description: `Scale seed description for query plan verification ${tIdx}`,
        number: tIdx + 1,
        position: tIdx * 10,
        status: statuses[tIdx % statuses.length],
        priority: priorities[tIdx % priorities.length],
        userId: pIdx === 0 && tIdx < 40 ? primary.user.id : secondary.user.id,
      };
    });
    await db.insert(schema.taskTable).values(rows);
  }

  const labelRows = Array.from({ length: 2000 }, (_, idx) => ({
    id: `perf-label-${idx}`,
    name: `tag-${idx}`,
    color: "#3b82f6",
    workspaceId: idx < 250 ? primary.workspace.id : secondary.workspace.id,
    taskId:
      idx < 50
        ? targetTaskIds[idx]
        : `perf-task-${(idx % 5) + 1}-${String(idx % 300).padStart(4, "0")}`,
  }));
  await db.insert(schema.labelTable).values(labelRows);

  const relationRows = Array.from({ length: 1500 }, (_, idx) => ({
    id: `perf-rel-${idx}`,
    sourceTaskId:
      idx < 50
        ? targetTaskIds[idx % 25]
        : `perf-task-${(idx % 5) + 1}-${String(idx % 300).padStart(4, "0")}`,
    targetTaskId: `perf-task-${(idx % 5) + 1}-${String((idx + 17) % 300).padStart(4, "0")}`,
    relationType: "subtask",
  }));
  await db.insert(schema.taskRelationTable).values(relationRows);

  const notificationRows = Array.from({ length: 1500 }, (_, idx) => ({
    id: `perf-notif-${idx}`,
    userId: idx < 40 ? primary.user.id : secondary.user.id,
    title: `Notification ${idx}`,
    content: "Task updated",
    type: "task_updated",
    isRead: idx % 2 === 0,
  }));
  await db.insert(schema.notificationTable).values(notificationRows);

  const auditRows = Array.from({ length: 1500 }, (_, idx) => ({
    id: `perf-audit-${String(idx).padStart(4, "0")}`,
    action: idx % 2 === 0 ? "feedback.post_approved" : "workspace.member_added",
    targetType: idx % 2 === 0 ? "post" : "workspace",
    targetId: `target-${idx}`,
    workspaceId:
      idx < 40
        ? primary.workspace.id
        : idx < 1200
          ? secondary.workspace.id
          : null,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, idx)),
  }));
  await db.insert(schema.adminAuditLogTable).values(auditRows);

  const pool = getDatabasePool();
  await pool.query("ANALYZE");

  const { app } = createApp();
  return {
    user: primary.user,
    workspaceId: primary.workspace.id,
    userId: primary.user.id,
    targetProjectId: primaryProjects[0].id,
    targetProjectSlug: primaryProjects[0].slug,
    sampleTaskIds: targetTaskIds,
    app,
  };
}

describe("PostgreSQL query performance, indexes, and N+1 guardrails", () => {
  beforeAll(async () => {
    state = await seedScaleDataset();
  }, 60_000);

  beforeEach(() => {
    mockAuthenticatedSession(state.user);
  });

  afterAll(async () => {
    await resetTestDatabase();
  });

  it("verifies all required hot-path indexes exist in pg_indexes", async () => {
    const pool = getDatabasePool();
    const { rows } = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const existing = new Set(rows.map((row) => row.indexname));
    const missing = REQUIRED_PUBLIC_INDEXES.filter((idx) => !existing.has(idx));
    expect(
      missing,
      `Missing required public indexes: ${missing.join(", ")}`,
    ).toEqual([]);
  });

  it("enforces EXPLAIN (ANALYZE, BUFFERS) latency, buffer, and index-scan budgets on hot queries", async () => {
    const pool = getDatabasePool();
    const queries: Array<{ name: string; sql: string; params: unknown[] }> = [
      {
        name: "board_tasks_page",
        sql: `SELECT t.id, t.title, t.status, t.position, u.name
              FROM task t
              LEFT JOIN "user" u ON t.assignee_id = u.id
              WHERE t.project_id = $1
              ORDER BY t.position ASC, t.id ASC
              LIMIT 50 OFFSET 0`,
        params: [state.targetProjectId],
      },
      {
        name: "board_tasks_count",
        sql: `SELECT count(*) FROM task WHERE project_id = $1`,
        params: [state.targetProjectId],
      },
      {
        name: "project_statistics_aggregation",
        sql: `SELECT t.project_id, count(*), count(CASE WHEN t.status IN ('done', 'archived') THEN 1 END), min(t.due_date)
              FROM task t
              INNER JOIN project p ON t.project_id = p.id
              WHERE p.workspace_id = $1 AND p.archived_at IS NULL
              GROUP BY t.project_id`,
        params: [state.workspaceId],
      },
      {
        name: "assigned_tasks_by_user",
        sql: `SELECT id, title, status, project_id
              FROM task
              WHERE assignee_id = $1
              ORDER BY created_at DESC
              LIMIT 50`,
        params: [state.userId],
      },
      {
        name: "batch_task_labels",
        sql: `SELECT id, name, color, task_id
              FROM label
              WHERE task_id = ANY($1::text[])
              ORDER BY id ASC
              LIMIT 100`,
        params: [state.sampleTaskIds],
      },
      {
        name: "batch_task_subtask_counts",
        sql: `SELECT source_task_id, count(*)
              FROM task_relation
              WHERE source_task_id = ANY($1::text[]) AND relation_type = 'subtask'
              GROUP BY source_task_id`,
        params: [state.sampleTaskIds],
      },
      {
        name: "user_notifications_feed",
        sql: `SELECT id, title, is_read, created_at
              FROM notification
              WHERE user_id = $1
              ORDER BY created_at DESC
              LIMIT 50`,
        params: [state.userId],
      },
      {
        name: "short_id_task_lookup",
        sql: `SELECT t.id, t.title, p.slug
              FROM task t
              INNER JOIN project p ON t.project_id = p.id
              WHERE p.workspace_id = $1 AND p.slug = $2 AND t.number = $3
              LIMIT 1`,
        params: [state.workspaceId, state.targetProjectSlug, 42],
      },
    ];

    for (const entry of queries) {
      const budget = budgets.sqlQueries[entry.name];
      expect(
        budget,
        `Missing budget for SQL query "${entry.name}"`,
      ).toBeDefined();
      const metrics = await explainQuery(pool, entry.sql, entry.params);
      if (metrics.executionTimeMs > budget.warnMs) {
        console.warn(
          `[perf:queries] WARN ${entry.name}: ${metrics.executionTimeMs}ms > warnMs=${budget.warnMs}ms`,
        );
      }
      explainReport[entry.name] = { ...metrics, budget };

      expect(
        metrics.executionTimeMs,
        `${entry.name} execution time ${metrics.executionTimeMs}ms exceeded failMs=${budget.failMs}ms`,
      ).toBeLessThanOrEqual(budget.failMs);

      expect(
        metrics.totalSharedBlocks,
        `${entry.name} touched ${metrics.totalSharedBlocks} shared blocks (budget=${budget.maxSharedBlocks})`,
      ).toBeLessThanOrEqual(budget.maxSharedBlocks);

      for (const forbiddenTable of budget.forbidSeqScanOn) {
        expect(
          metrics.seqScanTables,
          `${entry.name} performed forbidden Seq Scan on "${forbiddenTable}" (nodes: ${metrics.nodeTypes.join(", ")})`,
        ).not.toContain(forbiddenTable);
      }
    }

    writeGuardrailReport("query-explain-report.json", {
      timestamp: new Date().toISOString(),
      queries: explainReport,
    });
  });

  it("uses admin_audit_log_workspace_created_idx without Seq Scan for ?workspaceId= queries", async () => {
    const pool = getDatabasePool();
    const metrics = await explainQuery(
      pool,
      `SELECT id, action, target_type, target_id, workspace_id, created_at
       FROM admin_audit_log
       WHERE workspace_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 25 OFFSET 0`,
      [state.workspaceId],
    );
    expect(metrics.seqScanTables).not.toContain("admin_audit_log");
    expect(metrics.executionTimeMs).toBeLessThanOrEqual(80);
    expect(metrics.totalSharedBlocks).toBeLessThanOrEqual(600);
  });

  it("enforces bounded SQL query counts per API request (N+1 detector)", async () => {
    const pool = getDatabasePool();
    const routes: Array<{
      name: keyof GuardrailQueryBudgets;
      path: string;
    }> = [
      {
        name: "getProjectTasksPage",
        path: `/api/task/tasks/${state.targetProjectId}?limit=50`,
      },
      {
        name: "getWorkspaceProjects",
        path: `/api/project?workspaceId=${state.workspaceId}`,
      },
      {
        name: "getAssignedTasks",
        path: `/api/task/assigned?workspaceId=${state.workspaceId}`,
      },
      {
        name: "getUserNotifications",
        path: "/api/notification",
      },
      {
        name: "globalSearchTasks",
        path: `/api/search?q=invoice&workspaceId=${state.workspaceId}&type=tasks&limit=20`,
      },
    ];

    for (const route of routes) {
      const maxQueries = budgets.queryCounts[route.name];
      expect(
        maxQueries,
        `Missing query count budget for ${route.name}`,
      ).toBeDefined();
      const {
        result: response,
        queryCount,
        queries,
      } = await countPoolQueries(pool, () => state.app.request(route.path));
      expect(response.status, `${route.path} returned ${response.status}`).toBe(
        200,
      );
      queryCountReport[route.name] = {
        path: route.path,
        queryCount,
        maxQueries,
      };
      expect(
        queryCount,
        `${route.name} (${route.path}) executed ${queryCount} SQL queries (budget=${maxQueries}). Possible N+1 regression:\n${queries.join("\n")}`,
      ).toBeLessThanOrEqual(maxQueries);
    }

    writeGuardrailReport("query-count-report.json", {
      timestamp: new Date().toISOString(),
      endpoints: queryCountReport,
    });
  });
});

type GuardrailQueryBudgets = {
  getProjectTasksPage: number;
  getWorkspaceProjects: number;
  getAssignedTasks: number;
  getUserNotifications: number;
  globalSearchTasks: number;
};
