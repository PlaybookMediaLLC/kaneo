import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { listConversationMessagesFixture } from "../../../api/team/list-conversation-messages.fixture";
import { retryConversationMessageSendFixture } from "../../../api/team/retry-conversation-message-send.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { MessageEmailBar } from "./message-email-bar";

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

describe("MessageEmailBar", () => {
  it("shows To/CC/BCC, unverified sender badge, .eml download, and retry button on failed delivery", async () => {
    const api = mockApi();
    api.reply(retryConversationMessageSendFixture.ok({ sent: true }));
    api.reply(listConversationMessagesFixture.ok());
    const base = listConversationMessagesFixture.ok().items[0] ?? {
      id: "conversation_msg_1",
      senderType: "agent" as const,
      content: "Hi",
      isInternal: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      authorName: "Agent",
      authorPrincipalId: null,
      attachments: [],
      embeds: [],
      redactedAt: null,
      redactedByName: null,
      systemKind: null,
      systemActorPrincipalId: null,
      widgetMetadata: null,
      sendStatus: "sent" as const,
      scheduledSendAt: null,
      citations: [],
    };
    const view = renderComponent(
      <TeamRuntimeProvider value={team}>
        <MessageEmailBar
          workspaceId="ws_1"
          conversationId="conv_1"
          message={{
            ...base,
            emailTo: ["cust@acme.test"],
            emailCc: ["boss@acme.test"],
            emailBcc: ["audit@acme.test"],
            unverifiedSender: true,
            hasRawEml: true,
            channelDelivery: {
              channel: "email",
              status: "failed",
              errorCode: "smtp_421",
              error: "SMTP 421",
              sentAt: null,
              failedAt: "2026-01-01T00:00:00.000Z",
            },
          }}
        />
      </TeamRuntimeProvider>,
    );
    expect(view.getByText(/cust@acme.test/)).toBeVisible();
    expect(view.getByText(/boss@acme.test/)).toBeVisible();
    expect(view.getByText(/audit@acme.test/)).toBeVisible();
    expect(view.getByText("Unverified sender")).toBeVisible();
    expect(view.getByRole("button", { name: "Download .eml" })).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Retry send" }));
    await waitFor(() =>
      expect(api.calls("retryQuillsConversationMessageSend")).toHaveLength(1),
    );
  });
});
