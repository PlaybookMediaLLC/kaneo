import assert from "node:assert/strict";
import test from "node:test";
import { jsonRequest, launchBrowser, visible } from "@kaneo/browser-test";
import { origin, runBrowser, tls } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createProjectViaApi,
  createTaskViaApi,
  createWorkspaceViaApi,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "white-label controls, sending domain setup, custom role, and limited_collaborator shared view",
  { timeout: 120_000 },
  () =>
    runBrowser("m6-whitelabel-and-roles", async ({ browser, page }) => {
      await signUpViaApi(page, "wl-owner");
      const workspace = await createWorkspaceViaApi(page, "WhiteLabel Co");
      const project = await createProjectViaApi(
        page,
        workspace.id,
        "Client Delivery",
      );
      const sharedTask = await createTaskViaApi(page, project.id, {
        title: "Client review item",
      });
      const privateTask = await createTaskViaApi(page, project.id, {
        title: "Internal secret item",
      });

      // 1. White-label branding toggle + sending domain registration.
      await jsonRequest(page, `/api/quills/${workspace.id}/context`, "GET");
      await jsonRequest(
        page,
        `/api/quills/${workspace.id}/operations/powered-by`,
        "PUT",
        { showPoweredBy: false },
      );
      const portalConfig = await jsonRequest(
        page,
        `/api/quills-public/${workspace.id}/portal/config`,
        "GET",
      );
      assert.equal(portalConfig.branding.showPoweredBy, false);

      const domainRes = await jsonRequest(
        page,
        `/api/quills/${workspace.id}/support/email-channel/domains`,
        "POST",
        { domain: "mail.whitelabel-e2e.example" },
      );
      assert.equal(domainRes.domain, "mail.whitelabel-e2e.example");
      assert.ok(Array.isArray(domainRes.dnsRecords));

      // 2. Invite limited_collaborator, accept in second isolated browser, verify /shared isolation.
      const collabBrowser = await launchBrowser({ ignoreHTTPSErrors: tls });
      let collabPage;
      try {
        collabPage = await collabBrowser.newPage();
        const collabAccount = await signUpViaApi(collabPage, "wl-collab");
        const invite = await jsonRequest(
          page,
          "/api/auth/organization/invite-member",
          "POST",
          {
            organizationId: workspace.id,
            email: collabAccount.email,
            role: "limited_collaborator",
          },
        );
        await jsonRequest(
          collabPage,
          "/api/auth/organization/accept-invitation",
          "POST",
          { invitationId: invite.id },
        );
        const me = await jsonRequest(
          collabPage,
          "/api/auth/get-session",
          "GET",
        );
        await jsonRequest(page, `/api/task/${sharedTask.id}/shares`, "POST", {
          userId: me.user.id,
        });

        await collabPage.goto(
          `${origin}/dashboard/workspace/${workspace.id}/shared`,
        );
        await visible(collabPage, { by: "text", name: "Client review item" });

        // Unshared task stays inaccessible (404).
        const deniedStatus = await collabPage.evaluate(async (id) => {
          const res = await fetch(`/api/task/${id}`);
          return res.status;
        }, privateTask.id);
        assert.equal(deniedStatus, 404);
        assertZeroRuntimeErrors(
          collabBrowser,
          collabPage,
          "m6-whitelabel-collab",
        );
      } finally {
        await collabBrowser.close();
      }

      assertZeroRuntimeErrors(browser, page, "m6-whitelabel-owner");
    }),
);
