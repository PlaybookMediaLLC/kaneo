import assert from "node:assert/strict";
import test from "node:test";
import { visible } from "@kaneo/browser-test";
import { runBrowser } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskViaApi,
  createWorkspaceViaApi,
  navigateToBoard,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "golden path protections: board persistence, strict 400 on invalid dueBefore, escaped LIKE search, and zero runtime errors",
  { timeout: 120_000 },
  () =>
    runBrowser("golden-path-protections", async ({ browser, page }) => {
      await signUpViaApi(page, "gp-verify");
      const ws = await createWorkspaceViaApi(page, "Golden Path Workspace");
      const project = await createProjectViaApi(
        page,
        ws.id,
        "Golden Path Project",
      );
      const task = await createTaskViaApi(page, project.id, {
        title: "Protected Golden Card",
      });

      await navigateToBoard(page, ws.id, project.id);
      await visible(page, { by: "text", name: "Protected Golden Card" });

      // Reload persistence proof
      await page.reload();
      await visible(page, { by: "text", name: "Protected Golden Card" });

      // INC-003: malformed dueBefore must return 400 (never 500)
      const invalidDateStatus = await page.evaluate(async (projectId) => {
        const res = await fetch(
          `/api/task/tasks/${projectId}?dueBefore=2025-02-31`,
        );
        return res.status;
      }, project.id);
      assert.equal(
        invalidDateStatus,
        400,
        `Expected HTTP 400 for invalid dueBefore rollover date, got ${invalidDateStatus}`,
      );

      // INC-004: SQL LIKE wildcard '%' must NOT match unrelated tasks
      const wildcardSearch = await page.evaluate(async (wsId) => {
        const res = await fetch(
          `/api/search?q=%25&workspaceId=${wsId}&type=tasks`,
        );
        return { status: res.status, body: await res.json() };
      }, ws.id);
      assert.equal(wildcardSearch.status, 200);
      const matched = (wildcardSearch.body?.results ?? []).some(
        (item) => item.id === task.id,
      );
      assert.equal(
        matched,
        false,
        "Unescaped SQL LIKE wildcard '%' unexpectedly matched a task without '%' in its title",
      );

      // Unauthenticated probe on protected endpoint must return 401
      const unauthStatus = await page.evaluate(async (projectId) => {
        const res = await fetch(`/api/project/${projectId}`, {
          credentials: "omit",
        });
        return res.status;
      }, project.id);
      assert.equal(unauthStatus, 401);

      assertZeroRuntimeErrors(browser, page, "golden-path-protections");
    }),
);
