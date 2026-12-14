import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { MessagingChannelItem } from "../channel-types";
import { MessagingChannelCard } from "./messaging-channel-card";

const configuredChannel: MessagingChannelItem = {
  accountId: "channel_account_1",
  channel: "sms",
  configured: true,
  enabled: true,
  externalAccountId: "AC1234567890",
  phoneNumber: "+14155550199",
  pageId: null,
  guildId: null,
  webhookUrl: "/webhooks/sms/ws1",
  hasCredentials: true,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("MessagingChannelCard", () => {
  it("renders masked account details and invokes configure and disconnect actions", () => {
    const onConfigure = vi.fn();
    const onDisconnect = vi.fn();
    const view = renderComponent(
      <MessagingChannelCard
        item={configuredChannel}
        canManage
        onConfigure={onConfigure}
        onDisconnect={onDisconnect}
      />,
    );
    expect(view.getByText("SMS (Twilio)")).toBeInTheDocument();
    expect(view.getByText("+14••••0199")).toBeInTheDocument();
    expect(view.getByText("Connected")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: /Configure/i }));
    expect(onConfigure).toHaveBeenCalledWith(configuredChannel);
    fireEvent.click(view.getByRole("button", { name: /Disconnect/i }));
    expect(onDisconnect).toHaveBeenCalledWith(configuredChannel);
  });

  it("hides disconnect when unconfigured", () => {
    const view = renderComponent(
      <MessagingChannelCard
        item={{
          ...configuredChannel,
          configured: false,
          enabled: false,
          hasCredentials: false,
          phoneNumber: null,
          externalAccountId: null,
        }}
        canManage
        onConfigure={vi.fn()}
        onDisconnect={vi.fn()}
      />,
    );
    expect(
      view.queryByRole("button", { name: /Disconnect/i }),
    ).not.toBeInTheDocument();
  });
});
