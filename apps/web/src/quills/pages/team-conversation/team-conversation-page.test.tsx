import { updateConversationMessageFixture } from "../../api/team/update-conversation-message.fixture";
import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { getConversationTicketLinkFixture } from "../../api/team/get-conversation-ticket-link.fixture";
import { getConversationTypingFixture } from "../../api/team/get-conversation-typing.fixture";
import { getLinkedPostsForConversationFixture } from "../../api/team/get-linked-posts-for-conversation.fixture";
import { getUserFixture } from "../../api/team/get-user.fixture";
import { listConversationAttributesFixture } from "../../api/team/list-conversation-attributes.fixture";
import { listConversationMessagesFixture } from "../../api/team/list-conversation-messages.fixture";
import { listConversationTagsFixture } from "../../api/team/list-conversation-tags.fixture";
import { listConversationViewsFixture } from "../../api/team/list-conversation-views.fixture";
import { listConversationsFixture } from "../../api/team/list-conversations.fixture";
import { listPrincipalsFixture } from "../../api/team/list-principals.fixture";
import { listTeamsFixture } from "../../api/team/list-teams.fixture";
import { markConversationReadFixture } from "../../api/team/mark-conversation-read.fixture";
import { replyConversationFixture } from "../../api/team/reply-conversation.fixture";
import { sendConversationTypingFixture } from "../../api/team/send-conversation-typing.fixture";
import { describePageContract } from "../../test/contracts";
import { press } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { ShortcutListener } from "../../ui/upstream";
import { meta } from "./meta";
import {
  TeamConversationPage,
  type TeamConversationPageProps,
} from "./team-conversation-page";

type Api = ReturnType<typeof mockApi>;
const conversation = getConversationFixture.ok({
  id: "conversation_test_1",
  subject: "Export fails",
  visitorName: "Grace",
});
const row = (id: string) => ({ ...conversation, id, subject: id });
const reads = (overrides: Record<string, unknown> = {}) => ({
  getQuillsReplyFollowUps: getReplyFollowUpsFixture.ok(),
  getQuillsConversation: conversation,
  listQuillsConversationMessages: listConversationMessagesFixture.ok(),
  listQuillsConversations: listConversationsFixture.ok({
    items: [
      row("conversation_test_0"),
      conversation,
      row("conversation_test_2"),
    ],
  }),
  listQuillsPrincipals: listPrincipalsFixture.ok(),
  listQuillsConversationViews: listConversationViewsFixture.ok(),
  getQuillsConversationTyping: getConversationTypingFixture.ok(),
  listQuillsConversationTags: listConversationTagsFixture.ok(),
  getQuillsUser: getUserFixture.ok(),
  getQuillsConversationTicketLink: getConversationTicketLinkFixture.ok(),
  getQuillsLinkedPostsForConversation:
    getLinkedPostsForConversationFixture.ok(),
  listQuillsTeams: listTeamsFixture.ok(),
  listQuillsConversationAttributes: listConversationAttributesFixture.ok(),
  markQuillsConversationRead: markConversationReadFixture.ok(),
  replyQuillsConversation: replyConversationFixture.ok(),
  sendQuillsConversationTyping: sendConversationTypingFixture.ok(),
  listQuillsConversationViewers: { viewers: [] },
  setQuillsConversationViewer: {
    ok: true,
    expiresAt: "2026-11-01T10:00:25.000Z",
  },
  ...overrides,
});

/**
 * Answers each request by its operation. The panes load in parallel, so their order
 * is not fixed; every request takes the next queued reply and reads its own answer.
 */
function answer(api: Api, answers: Record<string, unknown> = reads()) {
  for (let index = 0; index < 40; index += 1)
    api.defer(({ resolve }) => {
      const request = api.calls().at(-1)!;
      const id = Object.keys(answers).find((operation) =>
        api.calls(operation).includes(request),
      );
      const messageId = new URL(request.url).searchParams.get("messageId");
      if (id === "listQuillsConversationMessages" && messageId) {
        if (messageId === "conversation_msg_missing")
          return resolve({ message: "Not found" }, 404);
        return resolve(
          listConversationMessagesFixture.ok({
            items: [
              {
                ...replyConversationFixture.ok().message,
                id: messageId,
                content: `Saved text ${messageId}`,
              },
            ],
          }),
        );
      }
      resolve(id ? answers[id] : { message: "Unexpected" }, id ? 200 : 500);
    });
}

function WithKeys(props: TeamConversationPageProps) {
  return (
    <>
      <ShortcutListener />
      <TeamConversationPage {...props} />
    </>
  );
}
const options = {
  params: { conversationId: "conversation_test_1" },
  search: { view: "mine", status: "open" },
};

describe("TeamConversationPage", () => {
  describePageContract(meta, TeamConversationPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 5; index += 1) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 5; index += 1) api.fail();
      },
    },
    ready: { prepare: () => answer(mockApi()) },
    done: { prepare: () => answer(mockApi()) },
  });

  describe("behavior", () => {
    it("lets the 101st teammate edit only their own internal note", async () => {
      const api = mockApi();
      const actor = {
        principalId: "principal_me",
        userId: "user_test_1",
        workspaceId: "workspace_test_1",
      };
      const note = (id: string) =>
        updateConversationMessageFixture.ok({
          id,
          conversationId: conversation.id,
          senderType: "agent",
          authorPrincipalId: id,
          isInternal: true,
          content: id === actor.principalId ? "My private note" : "Other note",
        });
      answer(
        api,
        reads({
          getQuillsWorkspaceContext: { actor },
          listQuillsPrincipals: listPrincipalsFixture.ok({ nextOffset: 100 }),
          listQuillsConversationMessages: listConversationMessagesFixture.ok({
            items: [note(actor.principalId), note("principal_other")],
          }),
        }),
      );
      const view = renderPage(TeamConversationPage, meta, options);
      const edit = await view.findByRole("button", { name: "Edit note" });
      fireEvent.click(edit);
      expect(await view.findByDisplayValue("My private note")).toBeVisible();
      expect(api.calls("listQuillsPrincipals")).toHaveLength(1);
      expect(api.calls("getQuillsWorkspaceContext")).toHaveLength(1);
    });
    it("loads an older saved message on hash changes and reports a missing target", async () => {
      const api = mockApi();
      answer(api);
      const view = renderPage(TeamConversationPage, meta, options);
      await view.findByRole("heading", { name: "Grace" });
      await view.router.navigate({ to: ".", hash: "conversation_msg_first" });
      expect(
        await view.findByText("Saved text conversation_msg_first"),
      ).toBeVisible();
      await view.router.navigate({ to: ".", hash: "conversation_msg_second" });
      expect(
        await view.findByText("Saved text conversation_msg_second"),
      ).toBeVisible();
      expect(view.queryByText("Saved text conversation_msg_first")).toBeNull();
      await view.router.navigate({ to: ".", hash: "conversation_msg_missing" });
      expect(
        await view.findByText("This saved message is no longer available."),
      ).toBeVisible();
    });
    it("shows the customer, the thread and the right panel, and reads an unread conversation once", async () => {
      const api = mockApi();
      answer(
        api,
        reads({
          getQuillsConversation: { ...conversation, unreadCount: 2 },
          listQuillsConversationMessages: listConversationMessagesFixture.ok({
            items: [
              {
                id: "message_test_1",
                conversationId: "conversation_test_1",
                senderType: "visitor",
                isInternal: false,
                authorPrincipalId: null,
                authorName: null,
                content: "The export button does nothing.",
                systemKind: null,
                systemActorPrincipalId: null,
                emailAuth: null,
                widgetMetadata: null,
                embeds: [],
                attachments: [],
                reactions: [],
                flaggedAt: null,
                createdAt: "2026-11-01T10:00:00.000Z",
                editedAt: null,
                redactedAt: null,
                redactedByPrincipalId: null,
                redactedByName: null,
                redactionReason: null,
                sendStatus: "sent",
                scheduledSendAt: null,
              },
            ],
          }),
        }),
      );
      const view = renderPage(TeamConversationPage, meta, options);
      expect(
        await view.findByRole("heading", { level: 1, name: "Grace" }),
      ).toBeInTheDocument();
      expect(
        await view.findByText("The export button does nothing."),
      ).toBeInTheDocument();
      expect(
        view.getByRole("complementary", { name: "Customer and details" }),
      ).toHaveTextContent("Conversation");
      expect(
        view.getByRole("heading", { level: 2, name: "Mine" }),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.calls("markQuillsConversationRead")).toHaveLength(1),
      );
      const messages = new URL(
        api.calls("listQuillsConversationMessages")[0]!.url,
      ).searchParams;
      expect(messages.get("includeInternal")).toBe("true");
    });

    it("lets the 101st teammate assign a conversation to themselves", async () => {
      const api = mockApi();
      const actor = {
        principalId: "principal_me",
        userId: "user_test_1",
        workspaceId: "workspace_test_1",
      };
      answer(
        api,
        reads({
          listQuillsPrincipals: listPrincipalsFixture.ok({ nextOffset: 100 }),
          getQuillsWorkspaceContext: { actor },
          assignQuillsConversation: {
            ...conversation,
            assignedAgentPrincipalId: actor.principalId,
          },
        }),
      );
      const view = renderPage(TeamConversationPage, meta, options);
      await view.findByRole("button", { name: "Assignee: Assign" });
      press("Assignee: Assign");
      fireEvent.click(await view.findByRole("menuitemradio", { name: /Me$/ }));
      await waitFor(() =>
        expect(api.calls("assignQuillsConversation")).toHaveLength(1),
      );
      expect(await api.calls("assignQuillsConversation")[0]!.json()).toEqual({
        assigneePrincipalId: actor.principalId,
      });
      expect(api.calls("listQuillsPrincipals")).toHaveLength(1);
      expect(api.calls("getQuillsWorkspaceContext")).toHaveLength(1);
    });

    it("shows the email security checks of the newest checked mail", async () => {
      const mail = (id: string, spf: "pass" | "fail") => ({
        id,
        conversationId: "conversation_test_1",
        senderType: "visitor" as const,
        isInternal: false,
        sendStatus: "sent" as const,
        scheduledSendAt: null,
        authorPrincipalId: null,
        authorName: null,
        content: id,
        systemKind: null,
        systemActorPrincipalId: null,
        emailAuth: { spf, dkim: "pass" as const, dmarc: "pass" as const },
        widgetMetadata: null,
        embeds: [],
        attachments: [],
        reactions: [],
        flaggedAt: null,
        createdAt: "2026-11-01T10:00:00.000Z",
        editedAt: null,
        redactedAt: null,
        redactedByPrincipalId: null,
        redactedByName: null,
        redactionReason: null,
      });
      answer(
        mockApi(),
        reads({
          listQuillsConversationMessages: listConversationMessagesFixture.ok({
            items: [mail("newest", "fail"), mail("older", "pass")],
          }),
        }),
      );
      const view = renderPage(TeamConversationPage, meta, options);
      const panel = await view.findByRole("complementary", {
        name: "Customer and details",
      });
      await waitFor(() => expect(panel).toHaveTextContent("Email security"));
      expect(panel).toHaveTextContent("SPFFailed");
    });

    it("moves through the list it came from and goes back to it", async () => {
      answer(mockApi());
      const view = renderPage(WithKeys, meta, options);
      await view.findByRole("link", { name: /conversation_test_2/ });
      fireEvent.keyDown(document.body, { key: "j" });
      await waitFor(() =>
        expect(view.router.state.location.href).toBe(
          "/feedback/workspace_test_1/conversations/conversation_test_2?view=mine&status=open",
        ),
      );
      press("Back to the list");
      await waitFor(() =>
        expect(view.router.state.location.href).toBe(
          "/feedback/workspace_test_1/conversations/mine?status=open",
        ),
      );
    });

    it("saves the list as a view beside the open conversation", async () => {
      answer(mockApi());
      const view = renderPage(TeamConversationPage, meta, options);
      await view.findByRole("heading", { level: 1, name: "Grace" });
      press("Filters");
      fireEvent.click(
        await view.findByRole("menuitem", { name: "Save as view…" }),
      );
      expect(
        await view.findByRole("dialog", { name: "Save as view" }),
      ).toBeInTheDocument();
    });

    it("includes active composer and return shortcuts in help", async () => {
      const api = mockApi();
      answer(api);
      const view = renderPage(WithKeys, meta, options);
      await view.findByLabelText("Reply to Grace…");
      fireEvent.keyDown(document.body, {
        key: "?",
        code: "Slash",
        shiftKey: true,
      });
      const dialog = await view.findByRole("dialog");
      expect(dialog).toHaveTextContent("Reply");
      expect(dialog).toHaveTextContent("Internal note");
      expect(dialog).toHaveTextContent("Return to list");
    });

    it("replies from the composer that R focuses", async () => {
      const api = mockApi();
      answer(api);
      const view = renderPage(WithKeys, meta, options);
      const box = await view.findByLabelText("Reply to Grace…");
      fireEvent.keyDown(document.body, { key: "r", code: "KeyR" });
      expect(box).toHaveFocus();
      fireEvent.change(box, { target: { value: "Fixed now" } });
      await waitFor(() =>
        expect(
          view.getByRole("button", { name: "Send to customer" }),
        ).toBeEnabled(),
      );
      fireEvent.keyDown(box, { key: "Enter" });
      await waitFor(() => expect(box).toHaveValue(""));
      expect(await api.calls("replyQuillsConversation")[0]!.json()).toEqual({
        followUpActions: [],
        content: "Fixed now",
      });
    });
  });
});
