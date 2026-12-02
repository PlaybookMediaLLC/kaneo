import { performance } from "node:perf_hooks";
import { eq } from "drizzle-orm";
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
  loadGuardrailBudgets,
  percentile,
  writeGuardrailReport,
} from "./helpers/perf-utils";

const budgets = loadGuardrailBudgets();

type SeededApiState = {
  user: typeof schema.userTable.$inferSelect;
  workspaceId: string;
  projectId: string;
  sampleTaskId: string;
  app: ReturnType<typeof createApp>["app"];
};

let state: SeededApiState;

async function measureEndpoint(
  name: string,
  samples: number,
  invoke: (iter: number) => Promise<Response>,
) {
  // One warmup call so connection pool and statement caches are initialized.
  const warmup = await invoke(-1);
  if (warmup.status >= 300) {
    const body = await warmup.text();
    throw new Error(
      `${name} warmup failed with HTTP ${warmup.status}: ${body}`,
    );
  }

  const durations: number[] = [];
  for (let idx = 0; idx < samples; idx += 1) {
    const start = performance.now();
    const res = await invoke(idx);
    const body = await res.arrayBuffer();
    const elapsed = performance.now() - start;
    if (res.status >= 300) {
      throw new Error(
        `${name} sample #${idx} failed with HTTP ${res.status}: ${Buffer.from(body).toString("utf8")}`,
      );
    }
    durations.push(elapsed);
  }
  durations.sort((a, b) => a - b);
  return {
    samples,
    p50Ms: percentile(durations, 50),
    p95Ms: percentile(durations, 95),
    maxMs: Number((durations.at(-1) ?? 0).toFixed(2)),
  };
}

describe("API endpoint speed and concurrent burst guardrails", () => {
  beforeAll(async () => {
    await resetTestDatabase();
    const member = await createWorkspaceMember({
      userName: "Latency Tester",
      workspaceName: "Latency Workspace",
      role: "owner",
    });

    const projects = [];
    for (let idx = 0; idx < 4; idx += 1) {
      const { project } = await createProjectFixture({
        workspaceId: member.workspace.id,
        name: `Speed Project ${idx}`,
        slug: `SPD${idx}`,
      });
      projects.push(project);
    }

    const tasks = Array.from({ length: 120 }, (_, idx) => ({
      id: `speed-task-${String(idx).padStart(4, "0")}`,
      projectId: projects[0].id,
      title: `Speed benchmark task ${idx}`,
      description: `Latency guardrail task payload ${idx}`,
      number: idx + 1,
      position: idx * 10,
      status: idx % 2 === 0 ? "to-do" : "in-progress",
      priority: "medium",
      userId: member.user.id,
    }));
    await db.insert(schema.taskTable).values(tasks);
    await db
      .update(schema.projectTable)
      .set({ lastTaskNumber: tasks.length })
      .where(eq(schema.projectTable.id, projects[0].id));
    await getDatabasePool().query("ANALYZE");

    const { app } = createApp();
    state = {
      user: member.user,
      workspaceId: member.workspace.id,
      projectId: projects[0].id,
      sampleTaskId: tasks[0].id,
      app,
    };
  }, 60_000);

  beforeEach(() => {
    mockAuthenticatedSession(state.user);
  });

  afterAll(async () => {
    await resetTestDatabase();
  });

  it("keeps core read/write endpoints within p95 and max latency budgets", async () => {
    const samples = budgets.apiLatency.samples;
    const report: Record<string, unknown> = {};

    const cases: Array<{
      key: string;
      invoke: (iter: number) => Promise<Response>;
    }> = [
      { key: "health", invoke: () => state.app.request("/api/health") },
      {
        key: "projectList",
        invoke: () =>
          state.app.request(`/api/project?workspaceId=${state.workspaceId}`),
      },
      {
        key: "boardTasks",
        invoke: () =>
          state.app.request(`/api/task/tasks/${state.projectId}?limit=50`),
      },
      {
        key: "taskDetail",
        invoke: () => state.app.request(`/api/task/${state.sampleTaskId}`),
      },
      {
        key: "globalSearch",
        invoke: () =>
          state.app.request(
            `/api/search?q=benchmark&workspaceId=${state.workspaceId}&limit=20`,
          ),
      },
      {
        key: "notifications",
        invoke: () => state.app.request("/api/notification"),
      },
      {
        key: "taskCreate",
        invoke: (iter) =>
          state.app.request(`/api/task/${state.projectId}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              title: `Latency check created task ${iter}`,
              description: "",
              priority: "medium",
              status: "to-do",
            }),
          }),
      },
      {
        key: "taskStatusUpdate",
        invoke: (iter) =>
          state.app.request(`/api/task/status/${state.sampleTaskId}`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              status: iter % 2 === 0 ? "in-progress" : "to-do",
            }),
          }),
      },
    ];

    for (const item of cases) {
      const budget = budgets.apiLatency.endpoints[item.key];
      expect(budget, `Missing latency budget for "${item.key}"`).toBeDefined();
      const stats = await measureEndpoint(item.key, samples, item.invoke);
      if (stats.p95Ms > budget.p95WarnMs) {
        console.warn(
          `[perf:api] WARN ${item.key}: p95=${stats.p95Ms}ms > p95WarnMs=${budget.p95WarnMs}ms`,
        );
      }
      report[item.key] = { ...stats, budget };

      expect(
        stats.p95Ms,
        `${item.key} p95=${stats.p95Ms}ms exceeded budget=${budget.p95FailMs}ms`,
      ).toBeLessThanOrEqual(budget.p95FailMs);
      expect(
        stats.maxMs,
        `${item.key} max=${stats.maxMs}ms exceeded budget=${budget.maxFailMs}ms`,
      ).toBeLessThanOrEqual(budget.maxFailMs);
    }

    writeGuardrailReport("api-latency-report.json", {
      timestamp: new Date().toISOString(),
      endpoints: report,
    });
  });

  it("handles concurrent read burst with zero errors and bounded tail latency", async () => {
    const burstBudget = budgets.apiLatency.burst;
    const paths = [
      `/api/task/tasks/${state.projectId}?limit=50`,
      `/api/project?workspaceId=${state.workspaceId}`,
      `/api/task/${state.sampleTaskId}`,
      `/api/search?q=benchmark&workspaceId=${state.workspaceId}&limit=20`,
      "/api/notification",
    ];

    const wallStart = performance.now();
    const outcomes = await Promise.all(
      Array.from({ length: burstBudget.concurrency }, async (_, idx) => {
        const path = paths[idx % paths.length];
        const reqStart = performance.now();
        const res = await state.app.request(path);
        await res.arrayBuffer();
        return {
          path,
          status: res.status,
          ms: performance.now() - reqStart,
        };
      }),
    );
    const wallMs = Number((performance.now() - wallStart).toFixed(2));
    const errors = outcomes.filter((o) => o.status >= 400);
    const sortedMs = outcomes.map((o) => o.ms).sort((a, b) => a - b);
    const p95Ms = percentile(sortedMs, 95);

    writeGuardrailReport("api-burst-report.json", {
      timestamp: new Date().toISOString(),
      concurrency: burstBudget.concurrency,
      wallMs,
      p95Ms,
      errorCount: errors.length,
      budget: burstBudget,
    });

    expect(errors.length).toBeLessThanOrEqual(burstBudget.maxErrors);
    expect(p95Ms).toBeLessThanOrEqual(burstBudget.p95FailMs);
    expect(wallMs).toBeLessThanOrEqual(burstBudget.wallFailMs);
  });
});
