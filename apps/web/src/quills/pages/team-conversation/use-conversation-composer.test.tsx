import { getReplyFollowUpsFixture } from "../../api/team/get-reply-follow-ups.fixture";
import { fireEvent } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect, it, vi } from "vite-plus/test";

import { replyConversationFixture } from "../../api/team/reply-conversation.fixture";
import { sendConversationTypingFixture } from "../../api/team/send-conversation-typing.fixture";
import { type TeamPermissions, TeamRuntimeProvider } from "../../team/runtime";
import { fill } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { ShortcutListener } from "../../ui/upstream";
import { ConversationComposer } from "./parts/conversation-composer";

const all = {
  read: true,
  create: true,
  update: true,
  delete: true,
  manageSettings: true,
};
const render = (
  element: ReactElement,
  permissions: Partial<TeamPermissions> = {},
) =>
  renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions: { ...all, ...permissions },
      }}
    >
      <ShortcutListener />
      {element}
    </TeamRuntimeProvider>,
  );
const composer = (
  <ConversationComposer
    workspaceId="workspace_test_1"
    conversationId="conversation_test_1"
    customerName="Grace"
  />
);

it("signals typing once, sends the reply with Enter and clears the box", async () => {
  const api = mockApi();
  api.reply(getReplyFollowUpsFixture.ok());
  api.reply(sendConversationTypingFixture.ok());
  api.reply(replyConversationFixture.ok());
  const view = render(composer);
  fill("Reply to Grace…", "Fixed");
  fill("Reply to Grace…", "Fixed now ");
  await vi.waitFor(() =>
    expect(
      view.getByRole("button", { name: "Send to customer" }),
    ).toBeEnabled(),
  );
  fireEvent.keyDown(view.getByLabelText("Reply to Grace…"), { key: "Enter" });
  await vi.waitFor(() =>
    expect(view.getByLabelText("Reply to Grace…")).toHaveValue(""),
  );
  expect(api.calls("sendQuillsConversationTyping")).toHaveLength(1);
  const [reply] = api.calls("replyQuillsConversation");
  expect(new URL(reply!.url).pathname).toBe(
    "/api/quills/workspace_test_1/conversations/conversation_test_1/reply",
  );
  expect(await reply!.json()).toEqual({
    content: "Fixed now",
    followUpActions: [],
  });
});
