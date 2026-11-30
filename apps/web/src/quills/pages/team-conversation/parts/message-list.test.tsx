import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getConversationFixture } from "../../../api/team/get-conversation.fixture";
import { replyConversationFixture } from "../../../api/team/reply-conversation.fixture";
import { useGetConversation } from "../../../hooks/team/use-get-conversation";
import { useListConversationMessages } from "../../../hooks/team/use-list-conversation-messages";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { MessageList } from "./message-list";

it("restores a recalled draft after its row disappears while another refetch is pending", async () => {
  const api = mockApi();
  const restore = vi.fn();
  const viewer = { kind: "user" as const, id: "u1" };
  const param = { workspaceId: "w1", conversationId: "c1" };
  const message = {
    ...replyConversationFixture.ok().message,
    content: "Scheduled reply",
    sendStatus: "scheduled" as const,
    scheduledSendAt: new Date(Date.now() + 3600000).toISOString(),
  };
  api.reply({ items: [message], hasMore: false, nextCursor: null });
  api.reply(getConversationFixture.ok());
  function Thread() {
    const messages = useListConversationMessages(
      { param, query: { limit: undefined } },
      viewer,
    );
    useGetConversation({ param }, viewer);
    return (
      <MessageList
        workspaceId="w1"
        conversationId="c1"
        closed
        messages={messages.data?.items ?? []}
        people={[]}
        customerName="Ada"
        onRestoreDraft={restore}
      />
    );
  }
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "w1",
        viewer,
        permissions: {
          read: true,
          create: true,
          update: true,
          delete: true,
          manageSettings: true,
        },
      }}
    >
      <Thread />
    </TeamRuntimeProvider>,
  );
  const undo = await view.findByRole("button", { name: "Undo" });
  api.reply({
    recalled: true,
    changed: true,
    messageId: message.id,
    conversationId: "c1",
    ticketId: null,
    content: "Recovered draft",
    attachmentIds: [],
  });
  api.reply({ items: [], hasMore: false, nextCursor: null });
  let finishConversation!: (body: unknown) => void;
  api.defer(({ resolve }) => {
    finishConversation = resolve;
  });
  fireEvent.click(undo);
  await waitFor(() => expect(view.queryByText("Scheduled reply")).toBeNull());
  await waitFor(() => expect(finishConversation).toBeTypeOf("function"));
  expect(restore).not.toHaveBeenCalled();
  finishConversation(getConversationFixture.ok());
  await waitFor(() => expect(restore).toHaveBeenCalledWith("Recovered draft"));
  expect(restore).toHaveBeenCalledTimes(1);
});
