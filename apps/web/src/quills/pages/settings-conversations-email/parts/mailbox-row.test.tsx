import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { disconnectMailboxFixture } from "../../../api/team/disconnect-mailbox.fixture";
import { listMailboxesFixture } from "../../../api/team/list-mailboxes.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { MailboxRow, type MailboxItem } from "./mailbox-row";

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

const sharedBox: MailboxItem = {
  id: "mbx_01h2xcejqtf2nbrexx3vqjhp41",
  provider: "gmail",
  accountKind: "shared",
  ownerPrincipalId: null,
  owningTeamId: null,
  emailAddress: "support@acme.test",
  displayName: "Support",
  aliases: [],
  status: "active",
  aiEnabled: true,
  lastSyncedAt: null,
  lastInboundAt: null,
  nextPollAt: null,
  syncStallAlertMinutes: 15,
  noInboundAlertMinutes: null,
  noInboundRespectOfficeHours: true,
  lastErrorCode: null,
  consecutiveFailures: 0,
  disconnectedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("MailboxRow", () => {
  it("shows non-destructive safe disconnect confirmation and disconnects", async () => {
    const api = mockApi();
    api.reply(disconnectMailboxFixture.ok({ disconnected: true }));
    api.reply(listMailboxesFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <MailboxRow workspaceId="ws_1" mailbox={sharedBox} />
      </TeamRuntimeProvider>,
    );
    fireEvent.click(view.getByRole("button", { name: "Safe disconnect" }));
    expect(
      await view.findByText(/Emails in your provider are never deleted/i),
    ).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Disconnect" }));
    await waitFor(() =>
      expect(api.calls("disconnectQuillsMailbox")).toHaveLength(1),
    );
  });
});
