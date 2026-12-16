import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { listConversationTagsFixture } from "../../../api/team/list-conversation-tags.fixture";
import { listMacrosFixture } from "../../../api/team/list-macros.fixture";
import { listPrincipalsFixture } from "../../../api/team/list-principals.fixture";
import { listTeamsFixture } from "../../../api/team/list-teams.fixture";
import { sendConversationTypingFixture } from "../../../api/team/send-conversation-typing.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { fill } from "../../../test/actions";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ShortcutListener, useCommandPaletteStore } from "../../../ui/upstream";
import { ConversationComposer } from "./conversation-composer";

const renderPicker = (manageSettings = true, update = true) =>
  renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "workspace_test_1",
        viewer: { kind: "user", id: "user_test_1" },
        permissions: {
          read: true,
          create: true,
          update,
          delete: true,
          manageSettings,
        },
      }}
    >
      <ShortcutListener />
      <ConversationComposer
        workspaceId="workspace_test_1"
        conversationId="conv_1"
        customerName="Ada"
      />
    </TeamRuntimeProvider>,
  );

const macro = createMacroFixture.ok({
  id: "macro_1",
  name: "Refund policy",
  body: "Receipt for {email} and {{customer.name}}.",
  actions: [{ type: "close" }],
});

describe("MacroPickerButton", () => {
  beforeEach(() => sessionStorage.clear());

  it("fetches only when opened and inserts literal text with pending actions", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    const view = renderPicker(false);
    expect(api.calls("listQuillsMacros")).toHaveLength(0);
    api.reply(listMacrosFixture.ok({ items: [macro] }));
    fireEvent.click(view.getByRole("button", { name: "Macros" }));
    expect(view.queryByRole("menuitem", { name: "Save as macro" })).toBeNull();
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Insert saved reply…" }),
    );
    expect(
      await view.findByText(/Only the last saved reply runs actions/),
    ).toBeVisible();
    fireEvent.click(await view.findByRole("option", { name: /Refund policy/ }));
    await waitFor(() =>
      expect(view.getByLabelText("Reply to Ada…")).toHaveValue(macro.body),
    );
    expect(api.calls("listQuillsMacros")).toHaveLength(1);
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    expect(
      view.getByRole("button", { name: "Remove all macro actions" }),
    ).toBeVisible();
  });

  it("limits the global command to the active writable reply composer", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    const view = renderPicker(false);
    api.reply(listMacrosFixture.ok({ items: [macro] }));
    act(() => useCommandPaletteStore.getState().insertSavedReply?.());
    expect(
      await view.findByRole("option", { name: /Refund policy/ }),
    ).toBeVisible();
    view.unmount();
    expect(useCommandPaletteStore.getState().insertSavedReply).toBeUndefined();
    const readOnly = renderPicker(false, false);
    expect(readOnly.queryByRole("button", { name: "Macros" })).toBeNull();
    expect(useCommandPaletteStore.getState().insertSavedReply).toBeUndefined();
  });

  it("prefills an admin's editor without sending the draft or changing its text", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    const view = renderPicker();
    api.reply(sendConversationTypingFixture.ok());
    fill("Reply to Ada…", "A **helpful** reply");
    api.reply(listPrincipalsFixture.ok());
    api.reply(listTeamsFixture.ok());
    api.reply(listConversationTagsFixture.ok());
    api.reply(
      createMacroFixture.ok({ name: "Helpful", body: "A **helpful** reply" }),
    );
    fireEvent.click(view.getByRole("button", { name: "Macros" }));
    fireEvent.click(
      await view.findByRole("menuitem", { name: "Save as macro" }),
    );
    const dialog = within(
      await view.findByRole("dialog", { name: "Create macro" }),
    );
    expect(dialog.getByLabelText("Reply text")).toHaveValue(
      "A **helpful** reply",
    );
    fireEvent.change(dialog.getByLabelText("Name"), {
      target: { value: "Helpful" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(api.calls("createQuillsMacro")).toHaveLength(1));
    expect(await api.calls("createQuillsMacro")[0]!.json()).toEqual({
      name: "Helpful",
      body: "A **helpful** reply",
      scope: "support",
      actions: [],
    });
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
    expect(view.getByLabelText("Reply to Ada…")).toHaveValue(
      "A **helpful** reply",
    );
  });
});
