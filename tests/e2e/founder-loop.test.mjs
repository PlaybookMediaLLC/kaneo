import assert from "node:assert/strict";
import test from "node:test";
import { click, jsonRequest, visible } from "@kaneo/browser-test";
import { origin, runBrowser } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskViaApi,
  createWorkspaceViaApi,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "founder loop: solo preset, delivery link, verified release draft, and human approval",
  { timeout: 120_000 },
  () =>
    runBrowser("founder-loop", async ({ browser, page }) => {
      await signUpViaApi(page, "founder");
      const workspace = await createWorkspaceViaApi(page, "Founder Launch WS");
      const project = await createProjectViaApi(
        page,
        workspace.id,
        "Core Product",
      );
      const task = await createTaskViaApi(page, project.id, {
        title: "Ship dark mode",
        status: "done",
      });

      // Initialize Quills workspace context & apply solo_founder preset.
      await jsonRequest(page, `/api/quills/${workspace.id}/context`, "GET");
      await jsonRequest(
        page,
        `/api/quills/${workspace.id}/settings/preset`,
        "POST",
        { preset: "solo_founder" },
      );

      // Create a public feedback post linked to the task and draft a verified release.
      const boardsRes = await jsonRequest(
        page,
        `/api/quills/${workspace.id}/boards`,
        "GET",
      );
      let board = boardsRes.items?.[0] ?? boardsRes.boards?.[0];
      if (!board) {
        board = await jsonRequest(
          page,
          `/api/quills/${workspace.id}/boards`,
          "POST",
          { name: "Feature Requests", slug: "feature-requests" },
        );
      }
      assert.ok(board?.id, "Expected feedback board");

      const postRes = await jsonRequest(
        page,
        `/api/quills/${workspace.id}/posts`,
        "POST",
        {
          boardId: board.id,
          title: "Dark mode for dashboard",
          content: "Please add dark mode.",
        },
      );
      const postId = postRes.post?.id ?? postRes.id;
      assert.ok(postId, "Expected created feedback post id");

      const draftRes = await jsonRequest(
        page,
        `/api/quills/${workspace.id}/releases/verify`,
        "POST",
        {
          version: "v1.0.0",
          title: "Dark mode launch",
          content: "Shipped dark mode across the workspace.",
          source: "manual",
          taskIds: [task.id],
          postIds: [postId],
        },
      );
      assert.equal(draftRes.release.status, "draft");

      // Open the dedicated Verified Releases UI, inspect hydrated items, and approve/ship.
      await page.goto(`${origin}/feedback/${workspace.id}/releases`);
      // The title shows in the release list, the detail header and the changelog draft.
      await visible(
        page,
        { by: "text", name: "Dark mode launch" },
        { first: true },
      );
      await visible(page, { by: "text", name: "Dark mode for dashboard" });
      await click(page, {
        by: "role",
        role: "button",
        name: "Approve and ship",
      });
      await visible(page, { by: "text", name: "Shipped" }, { first: true });

      const after = await jsonRequest(
        page,
        `/api/quills/${workspace.id}/releases/${draftRes.release.id}`,
        "GET",
      );
      assert.equal(after.release.status, "shipped");
      assertZeroRuntimeErrors(browser, page, "founder-loop");
    }),
);
