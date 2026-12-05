import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { MailboxItem } from "./mailbox-row";
import { MailboxRowActions } from "./mailbox-row-actions";

const baseBox: MailboxItem = {
  id: "mbx_01h2xcejqtf2nbrexx3vqjhp41",
  provider: "gmail",
  accountKind: "private",
  ownerPrincipalId: "principal_1",
  owningTeamId: null,
  emailAddress: "alex@acme.test",
  displayName: "Alex",
  aliases: [],
  status: "active",
  aiEnabled: false,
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

describe("MailboxRowActions", () => {
  it("hides AI toggle on private mailboxes and invokes sync and disconnect callbacks", () => {
    const onSync = vi.fn();
    const onDisconnectClick = vi.fn();
    const view = renderComponent(
      <MailboxRowActions
        mailbox={baseBox}
        canEdit
        aiPending={false}
        onToggleAi={vi.fn()}
        syncPending={false}
        onSync={onSync}
        reconnectPending={false}
        onReconnect={vi.fn()}
        onDisconnectClick={onDisconnectClick}
      />,
    );
    expect(view.queryByRole("switch")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Sync now" }));
    fireEvent.click(view.getByRole("button", { name: "Safe disconnect" }));
    expect(onSync).toHaveBeenCalledTimes(1);
    expect(onDisconnectClick).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when caller cannot edit the mailbox", () => {
    const view = renderComponent(
      <MailboxRowActions
        mailbox={{ ...baseBox, accountKind: "shared" }}
        canEdit={false}
        aiPending={false}
        onToggleAi={vi.fn()}
        syncPending={false}
        onSync={vi.fn()}
        reconnectPending={false}
        onReconnect={vi.fn()}
        onDisconnectClick={vi.fn()}
      />,
    );
    expect(view.container.firstChild).toBeNull();
  });
});
