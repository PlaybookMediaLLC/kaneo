import assert from "node:assert/strict";
import test from "node:test";
import {
  hidden,
  jsonRequest,
  launchBrowser,
  saveFailure,
  until,
  visible,
} from "@kaneo/browser-test";
import { origin, runBrowser, tls } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskViaApi,
  createWorkspaceViaApi,
  navigateToBoard,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "cross-workspace isolation blocks foreign access and workspace switching clears stale board data",
  { timeout: 120_000 },
  () =>
    runBrowser("workspace-isolation-e2e", async ({ browser, page }) => {
      await signUpViaApi(page, "tenant-a");
      const ws1 = await createWorkspaceViaApi(page, "Tenant A Workspace One");
      const project1 = await createProjectViaApi(page, ws1.id, "Secret Alpha");
      const secretTask = await createTaskViaApi(page, project1.id, {
        title: "Confidential Alpha Roadmap",
      });

      const ws2 = await createWorkspaceViaApi(page, "Tenant A Workspace Two");
      const project2 = await createProjectViaApi(page, ws2.id, "Clean Beta");
      await createTaskViaApi(page, project2.id, {
        title: "Public Beta Milestone",
      });

      // Verify switching from Workspace 1 board to Workspace 2 board never leaks stale task cards.
      await navigateToBoard(page, ws1.id, project1.id);
      await visible(page, { by: "text", name: "Confidential Alpha Roadmap" });
      await navigateToBoard(page, ws2.id, project2.id);
      await visible(page, { by: "text", name: "Public Beta Milestone" });
      await hidden(page, { by: "text", name: "Confidential Alpha Roadmap" });
      assertZeroRuntimeErrors(browser, page, "workspace-switch-owner");

      // Second completely isolated browser session (Tenant B outsider).
      const outsiderBrowser = await launchBrowser({ ignoreHTTPSErrors: tls });
      let outsiderPage;
      try {
        outsiderPage = await outsiderBrowser.newPage();
        await signUpViaApi(outsiderPage, "tenant-b");
        const outsiderWs = await createWorkspaceViaApi(
          outsiderPage,
          "Tenant B Workspace",
        );
        const outsiderProject = await createProjectViaApi(
          outsiderPage,
          outsiderWs.id,
          "Tenant B Own Project",
        );

        // Positive control: outsider CAN read their own project.
        const ownStatus = await outsiderPage.evaluate(async (id) => {
          const res = await fetch(`/api/project/${id}`);
          return res.status;
        }, outsiderProject.id);
        assert.equal(
          ownStatus,
          200,
          `Positive control failed for outsider's own project: HTTP ${ownStatus}`,
        );

        const deniedChecks = [
          [`/api/project?workspaceId=${ws1.id}`, "GET", null],
          [`/api/project/${project1.id}`, "GET", null],
          [`/api/task/tasks/${project1.id}`, "GET", null],
          [`/api/task/${secretTask.id}`, "GET", null],
          [`/api/task/status/${secretTask.id}`, "PUT", { status: "done" }],
          [`/api/task/${secretTask.id}`, "DELETE", null],
        ];

        for (const [path, method, body] of deniedChecks) {
          const status = await outsiderPage.evaluate(
            async ({ urlPath, httpMethod, payload }) => {
              const res = await fetch(urlPath, {
                method: httpMethod,
                headers: payload
                  ? { "content-type": "application/json" }
                  : undefined,
                body: payload ? JSON.stringify(payload) : undefined,
              });
              return res.status;
            },
            { urlPath: path, httpMethod: method, payload: body },
          );
          assert.ok(
            status === 403 || status === 404,
            `Outsider ${method} ${path} unexpectedly returned HTTP ${status}`,
          );
        }

        // Cross-tenant search must never return Tenant A's task.
        const searchOutcome = await outsiderPage.evaluate(async (wsId) => {
          const res = await fetch(
            `/api/search?q=Confidential&workspaceId=${wsId}&type=tasks`,
          );
          return {
            status: res.status,
            body: res.ok ? await res.json() : null,
          };
        }, ws1.id);
        assert.ok(
          searchOutcome.status === 403 ||
            searchOutcome.status === 404 ||
            (searchOutcome.status === 200 &&
              Array.isArray(searchOutcome.body?.results) &&
              searchOutcome.body.results.length === 0),
          `Outsider cross-workspace search leaked data: ${JSON.stringify(searchOutcome)}`,
        );

        // Navigate directly to Tenant A's board and wait for the backend denial/redirect to settle.
        const outsiderMonitor = outsiderBrowser.monitor(outsiderPage);
        const startIdx = outsiderMonitor.responses.length;
        await outsiderPage.goto(
          `${origin}/dashboard/workspace/${ws1.id}/project/${project1.id}/board`,
        );
        await until(async () => {
          const currentUrl = await outsiderPage.url();
          if (!currentUrl.includes(project1.id)) return true;
          return outsiderMonitor.responses
            .slice(startIdx)
            .some(
              (r) =>
                (new URL(r.url).pathname.includes(project1.id) ||
                  new URL(r.url).pathname.includes(ws1.id)) &&
                (r.status === 403 || r.status === 404),
            );
        }, "Outsider board denial or redirect settled");

        await hidden(outsiderPage, {
          by: "text",
          name: "Confidential Alpha Roadmap",
        });
      } catch (error) {
        if (outsiderPage) {
          await saveFailure(
            outsiderBrowser,
            outsiderPage,
            new URL(
              "../../.cache/e2e/workspace-isolation-outsider/",
              import.meta.url,
            ).pathname,
          );
        }
        throw error;
      } finally {
        await outsiderBrowser.close();
      }

      // Post-attack persistence proof: Tenant A's task was neither altered nor deleted.
      const persisted = await jsonRequest(page, `/api/task/${secretTask.id}`);
      assert.equal(persisted.title, "Confidential Alpha Roadmap");
      assert.equal(persisted.status, "to-do");
    }),
);
