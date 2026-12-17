import { fireEvent, waitFor } from "@testing-library/react";
import { press } from "../../../test/actions";
import { getConversationMessageRawFixture } from "../../../api/team/get-conversation-message-raw.fixture";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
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
function renderInbound(
  overrides: Partial<
    React.ComponentProps<typeof MessageEmailBar>["message"]
  > = {},
) {
  return renderComponent(
    <TeamRuntimeProvider value={team}>
      <MessageEmailBar
        workspaceId="ws_1"
        conversationId="conv_1"
        message={{
          ...base,
          senderType: "visitor",
          emailTo: ["help@acme.test"],
          hasRawEml: true,
          ...overrides,
        }}
      />
    </TeamRuntimeProvider>,
  );
}
describe("MessageEmailBar", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("opens a freshly signed archive only on explicit selection", async () => {
    const api = mockApi();
    const downloadUrl = "https://storage.test/message.eml";
    api.reply(getConversationMessageRawFixture.ok({ downloadUrl }));
    const tab = { location: { href: "" }, opener: window };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const view = renderInbound();
    press("Original email actions");
    expect(api.calls("getQuillsConversationMessageRaw")).toHaveLength(0);
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Download original (.eml)" }),
    );
    await waitFor(() => expect(tab.location.href).toBe(downloadUrl));
    expect(tab.opener).toBeNull();
  });
  it("explains missing historic email without requesting a URL", async () => {
    const api = mockApi();
    const view = renderInbound({ hasRawEml: false });
    press("Original email actions");
    expect(
      await view.findByRole("menuitem", { name: "Original email unavailable" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(api.calls("getQuillsConversationMessageRaw")).toHaveLength(0);
  });
  it("hides a retained archive after redaction", () => {
    const view = renderInbound({ redactedAt: "2026-01-01T00:00:00.000Z" });
    expect(
      view.queryByRole("button", { name: "Original email actions" }),
    ).toBeNull();
  });
  it("shows To/CC/BCC, unverified sender badge, and only retry button on failed delivery", async () => {
    const api = mockApi();
    api.reply(retryConversationMessageSendFixture.ok({ sent: true }));
    api.reply(listConversationMessagesFixture.ok());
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
    expect(
      view.queryByRole("button", { name: "Original email actions" }),
    ).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Retry send" }));
    await waitFor(() =>
      expect(api.calls("retryQuillsConversationMessageSend")).toHaveLength(1),
    );
  });
});
