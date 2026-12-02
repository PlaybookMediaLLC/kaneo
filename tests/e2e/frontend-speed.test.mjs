import assert from "node:assert/strict";
import test from "node:test";
import { until, value, visible } from "@kaneo/browser-test";
import { origin, runBrowser } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskViaApi,
  createWorkspaceViaApi,
  loadBudgets,
  signUpViaApi,
} from "./helpers.mjs";

const { frontendSpeed } = loadBudgets();

async function measureWarmNavigation(browser, page, url, waitReady) {
  const monitor = browser.monitor(page);
  // The previous page's trailing fetches land after its first card renders;
  // wait out a quiet window so they are not counted as this navigation's.
  let seen = monitor.responses.length;
  await until(async () => {
    await new Promise((r) => setTimeout(r, 400));
    const quiet = monitor.responses.length === seen;
    seen = monitor.responses.length;
    return quiet;
  }, "Previous navigation network-quiet");
  const startResponses = monitor.responses.length;

  await page.goto(url);
  await waitReady();
  await until(
    () =>
      page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        return Boolean(
          document.readyState === "complete" && nav && nav.loadEventEnd > 0,
        );
      }),
    `Complete load timing for ${url}`,
  );
  // Allow trailing React Query background fetches to register before counting.
  await new Promise((r) => setTimeout(r, 400));

  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    if (!nav) return null;
    return {
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
      loadCompleteMs: Math.round(nav.loadEventEnd),
      ttfbMs: Math.round(nav.responseStart),
    };
  });
  assert.ok(
    timing && timing.loadCompleteMs > 0,
    `Navigation timing unavailable for ${url}`,
  );

  const navResponses = monitor.responses.slice(startResponses);
  const apiGets = navResponses.filter(
    (r) => new URL(r.url).pathname.startsWith("/api/") && r.method === "GET",
  );
  const apiAll = navResponses.filter((r) =>
    new URL(r.url).pathname.startsWith("/api/"),
  );
  const getCounts = new Map();
  for (const res of apiGets) {
    const parsed = new URL(res.url);
    const key = `${res.method} ${parsed.pathname}${parsed.search}`;
    getCounts.set(key, (getCounts.get(key) ?? 0) + 1);
  }
  const duplicateGets = [...getCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([key, count]) => ({ key, count }));

  return {
    timing,
    apiRequestCount: apiAll.length,
    duplicateGets,
  };
}

function assertRouteBudgets(label, metrics) {
  console.log(
    `[frontend-speed] ${label}: dcl=${metrics.timing.domContentLoadedMs}ms load=${metrics.timing.loadCompleteMs}ms apiRequests=${metrics.apiRequestCount} dupGets=${metrics.duplicateGets.length}`,
  );
  assert.ok(
    metrics.timing.domContentLoadedMs <=
      frontendSpeed.warmDomContentLoadedFailMs,
    `${label} DCL ${metrics.timing.domContentLoadedMs}ms exceeded ${frontendSpeed.warmDomContentLoadedFailMs}ms`,
  );
  assert.ok(
    metrics.timing.loadCompleteMs <= frontendSpeed.warmLoadFailMs,
    `${label} load ${metrics.timing.loadCompleteMs}ms exceeded ${frontendSpeed.warmLoadFailMs}ms`,
  );
  assert.ok(
    metrics.apiRequestCount <= frontendSpeed.maxApiRequestsPerNav,
    `${label} fired ${metrics.apiRequestCount} API requests (budget=${frontendSpeed.maxApiRequestsPerNav})`,
  );
  assert.ok(
    metrics.duplicateGets.length <= frontendSpeed.maxDuplicateApiGets,
    `${label} fired duplicate GET requests: ${JSON.stringify(metrics.duplicateGets)}`,
  );
}

test(
  "authenticated board and task views meet warm load speed, request count, and zero-error budgets",
  { timeout: 120_000 },
  () =>
    runBrowser("frontend-speed-guardrail", async ({ browser, page }) => {
      await signUpViaApi(page, "speed");
      const workspace = await createWorkspaceViaApi(page, "Speed Workspace");
      const project = await createProjectViaApi(
        page,
        workspace.id,
        "Speed Board",
      );

      let firstTaskId = "";
      for (let idx = 0; idx < 30; idx += 1) {
        const task = await createTaskViaApi(page, project.id, {
          title: `Speed card ${idx}`,
          status:
            idx % 3 === 0 ? "to-do" : idx % 3 === 1 ? "in-progress" : "done",
        });
        if (idx === 0) firstTaskId = task.id;
      }

      const boardUrl = `${origin}/dashboard/workspace/${workspace.id}/project/${project.id}/board`;
      const taskUrl = `${origin}/dashboard/workspace/${workspace.id}/project/${project.id}/task/${firstTaskId}`;

      // Cold warmup so browser HTTP cache and assets are primed before warm check.
      await page.goto(boardUrl);
      await visible(page, { by: "text", name: "Speed card 0" });

      const boardMetrics = await measureWarmNavigation(
        browser,
        page,
        boardUrl,
        () => visible(page, { by: "text", name: "Speed card 0" }),
      );
      assertRouteBudgets("board", boardMetrics);

      const taskMetrics = await measureWarmNavigation(
        browser,
        page,
        taskUrl,
        () =>
          value(
            page,
            { by: "placeholder", name: "Click to add a title" },
            "Speed card 0",
          ),
      );
      assertRouteBudgets("task-detail", taskMetrics);

      assertZeroRuntimeErrors(
        browser,
        page,
        "frontend-speed-guardrail",
        frontendSpeed.maxErrors,
      );
    }),
);
