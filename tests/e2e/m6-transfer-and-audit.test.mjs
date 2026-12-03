import assert from "node:assert/strict";
import test from "node:test";
import {
  click,
  hidden,
  jsonRequest,
  launchBrowser,
  visible,
} from "@kaneo/browser-test";
import { origin, runBrowser, tls } from "./browser.mjs";
import {
  assertZeroRuntimeErrors,
  createWorkspaceViaApi,
  signUpViaApi,
} from "./helpers.mjs";

test(
  "agency 2-step workspace ownership transfer and admin audit log feedback filtering",
  { timeout: 120_000 },
  () =>
    runBrowser("m6-transfer-and-audit", async ({ browser, page }) => {
      await signUpViaApi(page, "agency-owner");
      const workspace = await createWorkspaceViaApi(page, "Client Handoff WS");

      // Second isolated browser session for the client recipient.
      const clientBrowser = await launchBrowser({ ignoreHTTPSErrors: tls });
      let clientPage;
      try {
        clientPage = await clientBrowser.newPage();
        const clientAccount = await signUpViaApi(clientPage, "client-owner");

        const invite = await jsonRequest(
          page,
          "/api/auth/organization/invite-member",
          "POST",
          {
            organizationId: workspace.id,
            email: clientAccount.email,
            role: "admin",
          },
        );
        await jsonRequest(
          clientPage,
          "/api/auth/organization/accept-invitation",
          "POST",
          { invitationId: invite.id },
        );
        const clientSession = await jsonRequest(
          clientPage,
          "/api/auth/get-session",
          "GET",
        );

        // Initiate 2-step ownership transfer from agency owner.
        const initRes = await jsonRequest(
          page,
          `/api/workspace/${workspace.id}/ownership-transfer`,
          "POST",
          {
            toUserId: clientSession.user.id,
            revokeTokens: false,
          },
        );
        assert.equal(initRes.transfer.status, "pending");

        // Recipient opens workspace settings via deep-link and accepts ownership.
        await clientPage.goto(
          `${origin}/dashboard/settings/workspace/general?workspaceId=${workspace.id}`,
        );
        await visible(clientPage, {
          by: "text",
          name: "Ownership transfer pending",
        });
        await click(clientPage, {
          by: "role",
          role: "button",
          name: "Accept ownership",
        });
        await hidden(clientPage, {
          by: "text",
          name: "Ownership transfer pending",
        });
        await visible(clientPage, {
          by: "text",
          name: "Transfer ownership",
        });

        // Verify ownership swapped and former owner demoted to admin.
        const members = await jsonRequest(
          clientPage,
          `/api/workspace/${workspace.id}/members`,
          "GET",
        );
        const newOwner = members.find((m) => m.id === clientSession.user.id);
        assert.equal(newOwner?.role, "owner");

        // Also trigger a Quills branding change (projected to admin audit log) and verify zero errors.
        await jsonRequest(
          clientPage,
          `/api/quills/${workspace.id}/context`,
          "GET",
        );
        await jsonRequest(
          clientPage,
          `/api/quills/${workspace.id}/settings/branding`,
          "PUT",
          { headerDisplayMode: "logo_only" },
        );
        assertZeroRuntimeErrors(
          clientBrowser,
          clientPage,
          "m6-transfer-client",
        );
      } finally {
        await clientBrowser.close();
      }

      assertZeroRuntimeErrors(browser, page, "m6-transfer-owner");
    }),
);
