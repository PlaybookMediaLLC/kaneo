import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  click,
  fill,
  hidden,
  jsonRequest,
  urlMatches,
  visible,
} from "@kaneo/browser-test";
import { origin } from "./browser.mjs";

export function loadBudgets() {
  const url = new URL("../../scripts/guardrails/budgets.json", import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

export async function post(page, path, body) {
  return jsonRequest(page, `/api/${path}`, "POST", body);
}

export async function signUpViaApi(page, prefix = "guardrail") {
  await page.goto(`${origin}/auth/sign-up`);
  const suffix = randomUUID();
  const email = `${prefix}-${suffix}@example.com`;
  const password = `Browser-test-${suffix}`;
  await post(page, "auth/sign-up/email", {
    name: `${prefix} Tester`,
    email,
    password,
  });
  return { email, password };
}

export async function createWorkspaceViaApi(
  page,
  name = "Guardrail workspace",
) {
  const workspace = await post(page, "auth/organization/create", {
    name,
    slug: `guardrail-${randomUUID()}`,
  });
  await post(page, "auth/organization/set-active", {
    organizationId: workspace.id,
  });
  return workspace;
}

export async function createProjectViaApi(
  page,
  workspaceId,
  name = "Guardrail Project",
) {
  return post(page, "project", {
    workspaceId,
    name,
    icon: "Folder",
    slug: `GR${randomUUID().slice(0, 6).toUpperCase()}`,
  });
}

export async function createTaskViaApi(page, projectId, overrides = {}) {
  return post(page, `task/${projectId}`, {
    title: "Seeded task",
    description: "",
    priority: "medium",
    status: "to-do",
    ...overrides,
  });
}

export async function createTaskOnBoard(page, title) {
  await click(page, { by: "title", name: "Add task" }, { first: true });
  await fill(page, { by: "placeholder", name: "Task title" }, title);
  await click(page, { by: "role", role: "button", name: "Create Task" });
  await hidden(page, { by: "placeholder", name: "Task title" });
  await visible(page, { by: "text", name: title });
}

export async function navigateToBoard(page, workspaceId, projectId) {
  await page.goto(
    `${origin}/dashboard/workspace/${workspaceId}/project/${projectId}/board`,
  );
  await urlMatches(page, new RegExp(`/project/${projectId}/board$`));
}

export function assertZeroRuntimeErrors(
  browser,
  page,
  context = "E2E flow",
  maxErrors = 0,
) {
  const monitor = browser.monitor(page);
  const serverErrors = monitor.responses.filter(
    (r) => new URL(r.url).pathname.startsWith("/api/") && r.status >= 500,
  );
  assert.ok(
    monitor.errors.length <= maxErrors,
    `${context}: uncaught page runtime errors: ${JSON.stringify(monitor.errors)}`,
  );
  assert.ok(
    monitor.consoleErrors.length <= maxErrors,
    `${context}: console.error messages emitted: ${JSON.stringify(monitor.consoleErrors)}`,
  );
  assert.ok(
    serverErrors.length <= maxErrors,
    `${context}: HTTP 5xx API responses detected: ${JSON.stringify(serverErrors)}`,
  );
}
