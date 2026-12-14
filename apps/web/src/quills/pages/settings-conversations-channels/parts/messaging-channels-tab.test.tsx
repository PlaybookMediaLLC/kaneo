import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { listMessagingChannelsFixture } from "../../../api/team/list-messaging-channels.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { MessagingChannelsTab } from "./messaging-channels-tab";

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

describe("MessagingChannelsTab", () => {
  it("lists messaging channels and opens the configure dialog", async () => {
    mockApi().reply(
      listMessagingChannelsFixture.ok({
        items: [
          {
            accountId: "channel_account_1",
            channel: "whatsapp",
            configured: true,
            enabled: true,
            externalAccountId: "102938475610293",
            phoneNumber: "+14155550199",
            pageId: null,
            guildId: null,
            webhookUrl: "/webhooks/whatsapp/ws1",
            hasCredentials: true,
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <MessagingChannelsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText("WhatsApp Business")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /Configure/i }));
    expect(
      await view.findByText(/Configure WhatsApp Business/i),
    ).toBeInTheDocument();
  });
});
