import { waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vite-plus/test";
import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { sendConversationTypingFixture } from "../../../api/team/send-conversation-typing.fixture";
import { replyConversationFixture } from "../../../api/team/reply-conversation.fixture";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { choose, fill, press } from "../../../test/actions";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { ConversationComposer } from "./conversation-composer";

const config = getReplyFollowUpsFixture.ok({
  version: 1,
  defaultName: "Resolve",
  presets: [{ name: "Resolve", actions: [{ type: "close" }] }],
});
function start() {
  const api = mockApi();
  api.reply(config);
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws",
        viewer: { kind: "user", id: "one" },
        permissions: {
          read: true,
          update: true,
          manageSettings: false,
          delete: false,
          create: false,
        },
      }}
    >
      <ConversationComposer
        workspaceId="ws"
        conversationId="one"
        customerName="Ada"
      />
    </TeamRuntimeProvider>,
  );
  return { api, view };
}
beforeEach(() => sessionStorage.clear());

it("skips the default for just one send and restores it on the next reply", async () => {
  const { api, view } = start();
  await view.findByText("Close conversation");
  press("Skip follow-ups for this reply");
  api.reply(sendConversationTypingFixture.ok());
  api.reply(replyConversationFixture.ok());
  fill("Reply to Ada…", "One");
  press("Send to customer");
  await view.findByText("Close conversation");
  api.reply(replyConversationFixture.ok());
  fill("Reply to Ada…", "Two");
  press("Send to customer");
  await waitFor(() =>
    expect(api.calls("replyQuillsConversation")).toHaveLength(2),
  );
  const [one, two] = api.calls("replyQuillsConversation");
  expect(await one!.json()).toEqual({ content: "One", followUpActions: [] });
  expect(await two!.json()).toEqual({
    content: "Two",
    followUpActions: [{ type: "close" }],
  });
});

it("refetches after conflicting edits and keeps saved changes when the next refresh fails", async () => {
  const { api, view } = start();
  await view.findByText("Close conversation");
  press("Edit follow-up actions");
  api.reply({}, 409);
  api.reply({ ...config, version: 2 });
  press("Turn off default");
  expect(await view.findByRole("alert")).toHaveTextContent("changed elsewhere");
  press("Cancel");
  await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  press("Edit follow-up actions");
  api.reply({ ...config, defaultName: null, version: 3 });
  api.fail();
  press("Turn off default");
  await view.findByRole("button", { name: "Make Resolve the default" });
  expect(
    (await api.calls("updateQuillsReplyFollowUps")[1]!.json()).version,
  ).toBe(2);
  press("Cancel");
  await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  expect(view.queryByText("Close conversation")).not.toBeInTheDocument();
  expect(view.getByText(/Couldn’t refresh/)).toBeVisible();
});

it("preserves a one-off action and the message on a rejected reply", async () => {
  const { api, view } = start();
  await view.findByText("Close conversation");
  press("Edit follow-up actions");
  press("Remove");
  api.reply({ items: [] });
  press("Add action");
  await choose("Actions", "Set priority");
  press("Use for this reply");
  api.reply(sendConversationTypingFixture.ok());
  api.reply({}, 409);
  fill("Reply to Ada…", "Three");
  press("Send to customer");
  await view.findByRole("alert");
  expect(view.getByLabelText("Reply to Ada…")).toHaveValue("Three");
  expect(view.getByText("Set priority")).toBeVisible();
  expect(api.calls("applyQuillsMacro")).toHaveLength(0);
});
