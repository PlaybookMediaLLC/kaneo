import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { adminDisconnectMailboxFixture } from "../../../api/team/admin-disconnect-mailbox.fixture";
import { listMailboxesFixture } from "../../../api/team/list-mailboxes.fixture";
import { listOffboardingMailboxesFixture } from "../../../api/team/list-offboarding-mailboxes.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { OffboardingMailboxesSection } from "./offboarding-mailboxes-section";

const team = {
  workspaceId: "ws_1",
  viewer: { kind: "user" as const, id: "user_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
  },
};

describe("OffboardingMailboxesSection", () => {
  it("lets admins disconnect a departed member mailbox", async () => {
    const api = mockApi();
    api.reply(adminDisconnectMailboxFixture.ok({ disconnected: true }));
    api.reply(listOffboardingMailboxesFixture.ok());
    api.reply(listMailboxesFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <OffboardingMailboxesSection
          workspaceId="ws_1"
          items={[
            {
              id: "mbx_01h2xcejqtf2nbrexx3vqjhp42",
              provider: "gmail",
              emailAddress: "ex@acme.test",
              displayName: "Ex Member",
              status: "active",
              ownerPrincipalId: null,
              ownerDisplayName: "Former Teammate",
              lastSyncedAt: null,
              disconnectedAt: null,
            },
          ]}
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.click(view.getByRole("button", { name: "Disconnect" }));
    const confirm = await view.findByRole("alertdialog");
    fireEvent.click(
      within(confirm).getByRole("button", { name: "Disconnect" }),
    );
    await waitFor(() =>
      expect(api.calls("adminDisconnectQuillsMailbox")).toHaveLength(1),
    );
  });
});
