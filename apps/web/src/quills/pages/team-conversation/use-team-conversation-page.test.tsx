import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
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

import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";

import { meta } from "./meta";
import { TeamConversationPage } from "./team-conversation-page";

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
      resolve(id ? answers[id] : { message: "Unexpected" }, id ? 200 : 500);
    });
}

const options = {
  params: { conversationId: "conversation_test_1" },
  search: { view: "mine", status: "open" },
};

it("does not mark the conversation read without the update permission", async () => {
  const api = mockApi();
  answer(
    api,
    reads({ getQuillsConversation: { ...conversation, unreadCount: 2 } }),
  );
  const view = renderPage(TeamConversationPage, meta, {
    ...options,
    permissions: { update: false },
  });
  await view.findByRole("heading", { level: 1, name: "Grace" });
  await view.findByRole("complementary", { name: "Customer and details" });
  await waitFor(() =>
    expect(api.calls("listQuillsConversationMessages")).toHaveLength(1),
  );
  expect(api.calls("markQuillsConversationRead")).toHaveLength(0);
});

it("restores a recalled scheduled message to the open composer without sending it", async () => {
  const api = mockApi();
  const message = {
    ...replyConversationFixture.ok().message,
    id: "conversation_msg_scheduled",
    conversationId: conversation.id,
    content: "Delayed delivery",
    sendStatus: "scheduled" as const,
    scheduledSendAt: new Date(Date.now() + 3600000).toISOString(),
  };
  answer(
    api,
    reads({
      listQuillsConversationMessages: listConversationMessagesFixture.ok({
        items: [message],
      }),
      recallQuillsScheduledMessage: {
        recalled: true,
        changed: true,
        messageId: message.id,
        conversationId: conversation.id,
        ticketId: null,
        content: "Restored text",
        attachmentIds: [],
      },
    }),
  );
  const view = renderPage(TeamConversationPage, meta, options);
  fireEvent.click(await view.findByRole("button", { name: "Undo" }));
  await waitFor(() =>
    expect(view.getByLabelText("Reply to Grace…")).toHaveValue("Restored text"),
  );
  expect(api.calls("recallQuillsScheduledMessage")).toHaveLength(1);
  expect(api.calls("replyQuillsConversation")).toHaveLength(0);
});
