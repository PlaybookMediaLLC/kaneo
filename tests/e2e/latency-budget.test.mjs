/**
 * Live API speed, p95 latency, and concurrent burst guardrail.
 *
 * Runs against a live Kaneo API base URL (KANEO_API_URL or KANEO_E2E_ORIGIN,
 * default http://localhost:18173 or https://localhost:18174 when KANEO_E2E_TLS=true)
 * and asserts core read/write endpoints and concurrent traffic stay within budgets.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import test from "node:test";
import { origin } from "./browser.mjs";

const BASE_URL = (process.env.KANEO_API_URL || origin).replace(/\/$/, "");

const budgets = JSON.parse(
  readFileSync(
    new URL("../../scripts/guardrails/budgets.json", import.meta.url),
    "utf8",
  ),
);

const SAMPLES = Number(
  process.env.KANEO_LATENCY_SAMPLES || budgets.apiLatency.samples || 10,
);
const HEALTH_BUDGET_MS = Number(
  process.env.KANEO_LATENCY_P95_MS ||
    budgets.apiLatency.endpoints.health.p95FailMs ||
    250,
);

function percentile(sorted, pct) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1),
  );
  return Math.round(sorted[idx] * 10) / 10;
}

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
  }

  captureCookies(response) {
    const setCookies = response.headers.getSetCookie?.() ?? [];
    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      const eqIdx = pair.indexOf("=");
      if (eqIdx > 0) {
        this.cookies.set(
          pair.slice(0, eqIdx).trim(),
          pair.slice(eqIdx + 1).trim(),
        );
      }
    }
  }

  async request(path, { method = "GET", body } = {}) {
    const headers = { origin: this.baseUrl };
    const cookie = this.cookieHeader();
    if (cookie) headers.cookie = cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    this.captureCookies(res);
    return res;
  }

  async json(path, options = {}) {
    const res = await this.request(path, options);
    const text = await res.text();
    assert.ok(
      res.ok,
      `${options.method || "GET"} ${path} failed (${res.status}): ${text}`,
    );
    return text ? JSON.parse(text) : null;
  }
}

async function measure(client, label, path, optionsOrFactory = {}) {
  const buildOpts =
    typeof optionsOrFactory === "function"
      ? optionsOrFactory
      : () => optionsOrFactory;

  const warmup = await client.request(path, buildOpts(-1));
  await warmup.arrayBuffer();
  assert.ok(
    warmup.status >= 200 && warmup.status < 300,
    `${label} warmup failed with HTTP ${warmup.status}`,
  );

  const times = [];
  for (let i = 0; i < SAMPLES; i += 1) {
    const start = performance.now();
    const res = await client.request(path, buildOpts(i));
    await res.arrayBuffer();
    const elapsed = performance.now() - start;
    assert.ok(
      res.status >= 200 && res.status < 300,
      `${label} sample ${i} failed with HTTP ${res.status}`,
    );
    times.push(elapsed);
  }
  times.sort((a, b) => a - b);
  return {
    label,
    p50: percentile(times, 50),
    p95: percentile(times, 95),
    max: Math.round(times.at(-1) * 10) / 10,
  };
}

test("health endpoint stays within p95 latency budget", async () => {
  const client = new CookieClient(BASE_URL);
  const stats = await measure(client, "health", "/api/health");
  console.log(
    `[latency-budget] ${stats.label}: p50=${stats.p50}ms p95=${stats.p95}ms max=${stats.max}ms (budget=${HEALTH_BUDGET_MS}ms)`,
  );
  assert.ok(
    stats.p95 <= HEALTH_BUDGET_MS,
    `Latency budget exceeded on /api/health: p95=${stats.p95}ms > ${HEALTH_BUDGET_MS}ms`,
  );
});

test("authenticated core API reads, writes, and concurrent burst stay within speed budgets", async () => {
  const client = new CookieClient(BASE_URL);
  const suffix = randomUUID();
  await client.json("/api/auth/sign-up/email", {
    method: "POST",
    body: {
      name: "Latency Guardrail",
      email: `latency-${suffix}@example.com`,
      password: `Latency-test-${suffix}`,
    },
  });
  const workspace = await client.json("/api/auth/organization/create", {
    method: "POST",
    body: { name: "Latency Workspace", slug: `lat-${suffix.slice(0, 8)}` },
  });
  await client.json("/api/auth/organization/set-active", {
    method: "POST",
    body: { organizationId: workspace.id },
  });
  const project = await client.json("/api/project", {
    method: "POST",
    body: {
      workspaceId: workspace.id,
      name: "Latency Board",
      icon: "Folder",
      slug: `LT${suffix.slice(0, 4).toUpperCase()}`,
    },
  });

  let sampleTaskId = "";
  for (let idx = 0; idx < 25; idx += 1) {
    const task = await client.json(`/api/task/${project.id}`, {
      method: "POST",
      body: {
        title: `Latency seed task ${idx}`,
        description: "Performance budget verification payload",
        priority: "medium",
        status: idx % 2 === 0 ? "to-do" : "in-progress",
      },
    });
    if (idx === 0) sampleTaskId = task.id;
  }

  const endpoints = [
    ["projectList", `/api/project?workspaceId=${workspace.id}`, {}],
    ["boardTasks", `/api/task/tasks/${project.id}?limit=50`, {}],
    ["taskDetail", `/api/task/${sampleTaskId}`, {}],
    [
      "globalSearch",
      `/api/search?q=Latency&workspaceId=${workspace.id}&limit=20`,
      {},
    ],
    ["notifications", "/api/notification", {}],
    [
      "taskStatusUpdate",
      `/api/task/status/${sampleTaskId}`,
      (iter) => ({
        method: "PUT",
        body: { status: iter % 2 === 0 ? "in-progress" : "to-do" },
      }),
    ],
  ];

  for (const [key, path, options] of endpoints) {
    const budget = budgets.apiLatency.endpoints[key];
    // Allow 2x budget over full HTTP + container network compared to in-process.
    const httpP95Budget = budget.p95FailMs * 2;
    const stats = await measure(client, key, path, options);
    console.log(
      `[latency-budget] ${key}: p50=${stats.p50}ms p95=${stats.p95}ms max=${stats.max}ms (budget=${httpP95Budget}ms)`,
    );
    assert.ok(
      stats.p95 <= httpP95Budget,
      `${key} p95=${stats.p95}ms exceeded HTTP budget ${httpP95Budget}ms`,
    );
  }

  const burstPaths = [
    `/api/task/tasks/${project.id}?limit=50`,
    `/api/project?workspaceId=${workspace.id}`,
    `/api/task/${sampleTaskId}`,
    `/api/search?q=Latency&workspaceId=${workspace.id}&limit=20`,
  ];
  const concurrency = Math.min(budgets.apiLatency.burst.concurrency, 8);
  const wallStart = performance.now();
  const burstResults = await Promise.all(
    Array.from({ length: concurrency }, async (_, idx) => {
      const start = performance.now();
      const res = await client.request(burstPaths[idx % burstPaths.length]);
      await res.arrayBuffer();
      return { status: res.status, ms: performance.now() - start };
    }),
  );
  const wallMs = Math.round((performance.now() - wallStart) * 10) / 10;
  const failures = burstResults.filter((r) => r.status >= 400);
  const burstP95 = percentile(
    burstResults.map((r) => r.ms).sort((a, b) => a - b),
    95,
  );
  const burstP95Budget = budgets.apiLatency.burst.p95FailMs * 2;
  const burstWallBudget = budgets.apiLatency.burst.wallFailMs * 2;
  console.log(
    `[latency-budget] burst(${concurrency}x): p95=${burstP95}ms wall=${wallMs}ms errors=${failures.length} (p95Budget=${burstP95Budget}ms wallBudget=${burstWallBudget}ms)`,
  );
  assert.equal(failures.length, 0, "Concurrent burst produced HTTP errors");
  assert.ok(
    burstP95 <= burstP95Budget,
    `Concurrent burst p95=${burstP95}ms exceeded ${burstP95Budget}ms`,
  );
  assert.ok(
    wallMs <= burstWallBudget,
    `Concurrent burst wall=${wallMs}ms exceeded ${burstWallBudget}ms`,
  );
});
