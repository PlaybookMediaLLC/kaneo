import assert from "node:assert/strict";
import test from "node:test";
import {
  click,
  hidden,
  jsonRequest,
  selector,
  until,
  visible,
} from "@kaneo/browser-test";
import { runBrowser } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskOnBoard,
  createTaskViaApi,
  createWorkspaceViaApi,
  navigateToBoard,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "task status change and deletion persist across reloads with zero runtime errors",
  { timeout: 90_000 },
  () =>
    runBrowser("board-workflows-lifecycle", async ({ browser, page }) => {
      await signUpViaApi(page, "workflow");
      const workspace = await createWorkspaceViaApi(page, "Workflow workspace");
      const project = await createProjectViaApi(
        page,
        workspace.id,
        "Workflow Project",
      );
      await createTaskViaApi(page, project.id, {
        title: "Control card stays visible",
      });
      await navigateToBoard(page, workspace.id, project.id);
      await visible(page, { by: "text", name: "Control card stays visible" });
      await createTaskOnBoard(page, "Audit guardrail pipeline");

      await click(page, { by: "text", name: "Audit guardrail pipeline" });

      // Wait until capabilities finish loading so status trigger becomes interactive.
      await until(async () => {
        const css = await selector(page, {
          by: "role",
          role: "button",
          name: "To Do",
        });
        return (
          css &&
          page.evaluate(
            (sel) =>
              document.querySelector(sel)?.getAttribute("aria-haspopup") ===
              "dialog",
            css,
          )
        );
      }, "Interactive status trigger");

      await click(page, { by: "role", role: "button", name: "To Do" });
      const updated = await browser
        .monitor(page)
        .response(/^\/api\/task\/status\//, "PUT", () =>
          click(page, { by: "role", role: "option", name: /^In Progress/ }),
        );
      assert.equal(updated.status, "in-progress");

      await page.reload();
      await visible(page, { by: "role", role: "button", name: "In Progress" });

      // Reverse action: delete task and wait for control card to confirm board data loaded.
      const deleteRes = await page.evaluate(async (taskId) => {
        const res = await fetch(`/api/task/${taskId}`, { method: "DELETE" });
        return res.status;
      }, updated.id);
      assert.ok(
        deleteRes >= 200 && deleteRes < 300,
        `Expected 2xx DELETE /api/task/${updated.id}, got ${deleteRes}`,
      );

      await navigateToBoard(page, workspace.id, project.id);
      await visible(page, { by: "text", name: "Control card stays visible" });
      await hidden(page, { by: "text", name: "Audit guardrail pipeline" });
      await page.reload();
      await visible(page, { by: "text", name: "Control card stays visible" });
      await hidden(page, { by: "text", name: "Audit guardrail pipeline" });
      assertZeroRuntimeErrors(browser, page, "board-workflows-lifecycle");
    }),
);

test(
  "search returns matching tasks and excludes non-matching tasks",
  { timeout: 90_000 },
  () =>
    runBrowser("board-workflows-search", async ({ browser, page }) => {
      await signUpViaApi(page, "search");
      const workspace = await createWorkspaceViaApi(page, "Search workspace");
      const project = await createProjectViaApi(
        page,
        workspace.id,
        "Search Project",
      );
      await createTaskViaApi(page, project.id, {
        title: "Quarterly ledger reconciliation alpha",
        description: "Verify exact search match",
      });
      await createTaskViaApi(page, project.id, {
        title: "Unrelated onboarding checklist beta",
        description: "Should not match ledger query",
      });

      await navigateToBoard(page, workspace.id, project.id);
      await visible(page, {
        by: "text",
        name: "Quarterly ledger reconciliation alpha",
      });

      const payload = await jsonRequest(
        page,
        `/api/search?q=reconciliation&workspaceId=${workspace.id}&type=tasks&limit=20`,
      );
      assert.equal(payload.results.length, 1);
      assert.equal(
        payload.results[0].title,
        "Quarterly ledger reconciliation alpha",
      );
      assertZeroRuntimeErrors(browser, page, "board-workflows-search");
    }),
);
