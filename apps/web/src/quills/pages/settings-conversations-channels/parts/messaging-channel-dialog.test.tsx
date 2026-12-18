import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { upsertMessagingChannelFixture } from "../../../api/team/upsert-messaging-channel.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import type { MessagingChannelItem } from "../channel-types";
import { MessagingChannelDialog } from "./messaging-channel-dialog";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

const discordItem: MessagingChannelItem = {
  accountId: null,
  channel: "discord",
  configured: false,
  enabled: false,
  externalAccountId: null,
  phoneNumber: null,
  pageId: null,
  guildId: null,
  webhookUrl: null,
  hasCredentials: false,
  updatedAt: null,
};

describe("MessagingChannelDialog", () => {
  it("validates Discord public key format before submitting", async () => {
    const onClose = vi.fn();
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <MessagingChannelDialog
          workspaceId="workspace_test_1"
          item={discordItem}
          onClose={onClose}
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.change(view.getByLabelText(/Discord Application Public Key/i), {
      target: { value: "not-hex" },
    });
    fireEvent.click(view.getByRole("button", { name: /Save changes/i }));
    expect(
      await view.findByText(/exactly 64 hexadecimal characters/i),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("submits valid channel configuration and closes the dialog", async () => {
    const onClose = vi.fn();
    mockApi().reply(upsertMessagingChannelFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <MessagingChannelDialog
          workspaceId="workspace_test_1"
          item={discordItem}
          onClose={onClose}
        />
      </TeamRuntimeProvider>,
    );
    fireEvent.change(view.getByLabelText(/Discord Application ID/i), {
      target: { value: "123456789012345678" },
    });
    fireEvent.click(view.getByRole("button", { name: /Save changes/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
