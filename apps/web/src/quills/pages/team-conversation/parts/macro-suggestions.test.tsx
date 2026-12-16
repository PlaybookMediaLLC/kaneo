import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { listMacrosFixture } from "../../../api/team/list-macros.fixture";
import { sendConversationTypingFixture } from "../../../api/team/send-conversation-typing.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ConversationComposer } from "./conversation-composer";

const items = [
  createMacroFixture.ok({ id: "m1", name: "Refund", body: "First" }),
  createMacroFixture.ok({ id: "m2", name: "Reference", body: "Second" }),
];

function renderMenu() {
  const api = mockApi();
  api.reply(getReplyFollowUpsFixture.ok());
  const view = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions: {
          read: true,
          update: true,
          create: true,
          delete: false,
          manageSettings: false,
        },
      }}
    >
      <ConversationComposer
        workspaceId="workspace_test_1"
        conversationId="conversation_1"
        customerName="Bill"
      />
    </TeamRuntimeProvider>,
  );
  const box = view.getByLabelText("Reply to Bill…");
  return { view, api, box };
}

describe("MacroSuggestions", () => {
  beforeEach(() => sessionStorage.clear());
  it("moves in both directions, keeps focus and replaces the token before the caret", async () => {
    const { view, api, box } = renderMenu();
    api.reply(listMacrosFixture.ok({ items }));
    api.reply(sendConversationTypingFixture.ok());
    box.focus();
    fireEvent.change(box, {
      target: { value: "Hi\n/ref again", selectionStart: 7, selectionEnd: 7 },
    });
    const second = await view.findByRole("option", { name: /Reference/ });
    fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(box).toHaveAttribute("aria-activedescendant", second.id);
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(second).toHaveAttribute("aria-selected", "false");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(box).toHaveValue("Hi\nSecond again");
    expect(box).toHaveFocus();
    expect(box).not.toHaveAttribute("aria-controls");
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
  });

  it("ignores embedded slashes, IME confirmation and Escape without sending", async () => {
    const { view, api, box } = renderMenu();
    api.reply(sendConversationTypingFixture.ok());
    fireEvent.change(box, { target: { value: "https://example.test/ref" } });
    await waitFor(() =>
      expect(api.calls("sendQuillsConversationTyping")).toHaveLength(1),
    );
    expect(api.calls("listQuillsMacros")).toHaveLength(0);
    api.reply(listMacrosFixture.ok({ items }));
    fireEvent.change(box, { target: { value: "/ref" } });
    expect(await view.findByRole("listbox")).toBeVisible();
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(view.getByRole("listbox")).toBeVisible();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box).toHaveValue("/ref");
    expect(view.queryByRole("listbox")).toBeNull();
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
  });

  it("keeps Retry reachable by keyboard and returns focus to the reply", async () => {
    const { view, api, box } = renderMenu();
    api.fail();
    api.reply(sendConversationTypingFixture.ok());
    box.focus();
    fireEvent.change(box, { target: { value: "/ref" } });
    const retry = await view.findByRole("button", { name: "Try again" });
    retry.focus();
    expect(retry).toHaveFocus();
    api.reply(listMacrosFixture.ok({ items }));
    fireEvent.click(retry);
    expect(await view.findByRole("listbox")).toBeVisible();
    expect(box).toHaveFocus();
    expect(api.calls("listQuillsMacros")).toHaveLength(2);
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
  });

  it("keeps unmatched and denied searches from becoming replies", async () => {
    const { view, api, box } = renderMenu();
    api.reply(listMacrosFixture.ok({ items }));
    api.reply(sendConversationTypingFixture.ok());
    fireEvent.change(box, { target: { value: "/absent" } });
    expect(await view.findByText("No matching saved replies.")).toBeVisible();
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.keyDown(box, { key: "Escape" });
    api.reply(listMacrosFixture.problem(403).body, 403);
    fireEvent.change(box, { target: { value: "/ref" } });
    expect(await view.findByRole("alert")).toBeVisible();
    expect(view.queryByRole("option")).toBeNull();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
  });
});
