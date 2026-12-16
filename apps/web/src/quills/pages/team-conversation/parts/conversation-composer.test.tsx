import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { act, fireEvent } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { addConversationNoteFixture } from "../../../api/team/add-conversation-note.fixture";
import { applyMacroFixture } from "../../../api/team/apply-macro.fixture";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { listMacrosKey } from "../../../api/team/list-macros";
import { listMacrosFixture } from "../../../api/team/list-macros.fixture";
import { createFilesFixture } from "../../../api/team/create-files.fixture";
import { createUploadFixture } from "../../../api/team/create-upload.fixture";
import { replyConversationFixture } from "../../../api/team/reply-conversation.fixture";
import { sendConversationTypingFixture } from "../../../api/team/send-conversation-typing.fixture";
import {
  type TeamPermissions,
  TeamRuntimeProvider,
} from "../../../team/runtime";
import { fill, press } from "../../../test/actions";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ShortcutListener } from "../../../ui/upstream";
import { ConversationComposer } from "./conversation-composer";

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

describe("ConversationComposer", () => {
  it("inserts a picked emoji at the caret", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(sendConversationTypingFixture.ok());
    const view = render(composer);
    fill("Reply to Grace…", "Thanks!");
    const box = view.getByLabelText("Reply to Grace…") as HTMLTextAreaElement;
    box.setSelectionRange(6, 6);
    press("Add an emoji");
    fireEvent.click(await view.findByRole("menuitem", { name: "Insert 🎉" }));
    expect(box).toHaveValue("Thanks🎉!");
  });

  it("uploads the chosen files and sends them with the reply", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(sendConversationTypingFixture.ok());
    api.reply(
      createUploadFixture.ok({
        key: "workspace/quills/file/a.pdf",
        uploadUrl: "https://storage.example.test/upload",
      }),
    );
    api.reply({});
    api.reply(createFilesFixture.ok({ id: "file_test_1" }));
    api.reply(replyConversationFixture.ok());
    const view = render(composer);
    const invoice = new File(["%PDF"], "invoice.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(view.getByLabelText("Attach files"), {
      target: { files: [invoice] },
    });
    expect(view.getByText("invoice.pdf")).toBeInTheDocument();
    fill("Reply to Grace…", "Here it is");
    await vi.waitFor(() =>
      expect(
        view.getByRole("button", { name: "Send to customer" }),
      ).toBeEnabled(),
    );
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    expect(await api.calls("createQuillsUpload")[0]!.json()).toMatchObject({
      purpose: "file",
      filename: "invoice.pdf",
      contentType: "application/pdf",
      size: 4,
    });
    expect(await api.calls("replyQuillsConversation")[0]!.json()).toEqual({
      content: "Here it is",
      followUpActions: [],
      attachmentIds: ["file_test_1"],
    });
    await vi.waitFor(() => expect(view.queryByText("invoice.pdf")).toBeNull());
  });

  it("keeps text typed while the files uploaded", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(sendConversationTypingFixture.ok());
    api.reply(
      createUploadFixture.ok({ uploadUrl: "https://storage.example.test/up" }),
    );
    api.reply({});
    api.reply(createFilesFixture.ok({ id: "file_test_1" }));
    let finish = () => {};
    api.defer(({ resolve }) => {
      finish = () => resolve(replyConversationFixture.ok());
    });
    const view = render(composer);
    fireEvent.change(view.getByLabelText("Attach files"), {
      target: {
        files: [new File(["x"], "a.pdf", { type: "application/pdf" })],
      },
    });
    fill("Reply to Grace…", "First");
    await vi.waitFor(() =>
      expect(
        view.getByRole("button", { name: "Send to customer" }),
      ).toBeEnabled(),
    );
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    fill("Reply to Grace…", "Next message");
    finish();
    await vi.waitFor(() => expect(view.queryByText("a.pdf")).toBeNull());
    expect(view.getByLabelText("Reply to Grace…")).toHaveValue("Next message");
  });

  it("switches to a note with N, sends no typing signal, and keeps the text when it fails", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    const failed = addConversationNoteFixture.problem(429);
    api.reply(failed.body, failed.status);
    const view = render(composer);
    fireEvent.keyDown(document.body, { key: "n", code: "KeyN" });
    const box = await view.findByLabelText("Write a note for the team…");
    expect(box).toHaveFocus();
    fill("Write a note for the team…", "Check the invoice");
    press("Add note");
    expect(await view.findByRole("alert")).toBeInTheDocument();
    expect(box).toHaveValue("Check the invoice");
    expect(api.calls("sendQuillsConversationTyping")).toHaveLength(0);
    expect(api.calls("addQuillsConversationNote")).toHaveLength(1);
  });

  it("keeps a private draft in note mode when reply permission is granted", () => {
    sessionStorage.clear();
    const thread = (update: boolean, commentInternal = true) => (
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_test_1" },
          permissions: { ...all, update, commentInternal },
        }}
      >
        {composer}
      </TeamRuntimeProvider>
    );
    const view = renderComponent(thread(false, false));
    view.rerender(thread(true));
    expect(view.getByLabelText("Reply to Grace…")).toBeVisible();
    view.rerender(thread(false));
    fill("Write a note for the team…", "Internal only");
    view.rerender(thread(true));
    expect(view.getByLabelText("Write a note for the team…")).toHaveValue(
      "Internal only",
    );
    expect(view.queryByLabelText("Reply to Grace…")).toBeNull();
    sessionStorage.clear();
  });

  it("offers only notes without the update permission", () => {
    const view = render(composer, { update: false });
    expect(
      view.getByLabelText("Write a note for the team…"),
    ).toBeInTheDocument();
    expect(view.queryByRole("button", { name: /^Mode/ })).toBeNull();
  });
});

const refund = createMacroFixture.ok({
  id: "macro_refund",
  name: "Billing refund",
  body: "Your **refund** is on its way.",
  actions: [{ type: "close" }],
});

describe("Saved replies", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });
  it("filters by name and replaces just the slash query without sending or applying", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(
      listMacrosFixture.ok({
        items: [
          createMacroFixture.ok({ name: "Billing", body: "Refund terms" }),
          refund,
        ],
      }),
    );
    api.reply(sendConversationTypingFixture.ok());
    const view = render(composer, { manageSettings: false });
    const box = view.getByLabelText("Reply to Grace…");
    fill("Reply to Grace…", "Hello /REF");
    expect(
      await view.findByRole("option", { name: /Billing refund/ }),
    ).toHaveAttribute("aria-selected", "true");
    expect(view.getAllByRole("option")).toHaveLength(1);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(box).toHaveValue("Hello " + refund.body);
    expect(view.queryByRole("listbox")).toBeNull();
    expect(api.calls("replyQuillsConversation")).toHaveLength(0);
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    expect(api.calls("listQuillsMacros")[0]?.url).toContain("surface=support");
  });

  it("waits for the reply to succeed and applies only once even on repeated Enter", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(listMacrosFixture.ok({ items: [refund] }));
    api.reply(sendConversationTypingFixture.ok());
    let finish = () => {};
    api.defer(({ resolve }) => {
      finish = () => resolve(replyConversationFixture.ok());
    });
    api.reply(applyMacroFixture.ok({ applied: ["Closed"] }));
    const view = render(composer);
    const box = view.getByLabelText("Reply to Grace…");
    fill("Reply to Grace…", "/ref");
    fireEvent.click(
      await view.findByRole("option", { name: /Billing refund/ }),
    );
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.keyDown(box, { key: "Enter" });
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    finish();
    await vi.waitFor(() =>
      expect(api.calls("applyQuillsMacro")).toHaveLength(1),
    );
    const apply = api.calls("applyQuillsMacro")[0]!;
    expect(apply.url).toContain("/workspace_test_1/macros/macro_refund/apply");
    expect(await apply.json()).toEqual({
      conversationId: "conversation_test_1",
    });
    expect(box).toHaveValue("");
  });

  async function chooseRefund() {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    api.reply(listMacrosFixture.ok({ items: [refund] }));
    api.reply(sendConversationTypingFixture.ok());
    const view = render(composer);
    const box = view.getByLabelText("Reply to Grace…");
    fill("Reply to Grace…", "/ref");
    fireEvent.click(
      await view.findByRole("option", { name: /Billing refund/ }),
    );
    return { api, view, box };
  }

  it("keeps a slash query typed during a slow send in the next draft", async () => {
    const { api, box, view } = await chooseRefund();
    let finish = () => {};
    api.defer(({ resolve }) => {
      finish = () => resolve(replyConversationFixture.ok());
    });
    api.reply(applyMacroFixture.ok({ applied: ["Closed"] }));
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    fill("Reply to Grace…", "/ref");
    finish();
    await vi.waitFor(() =>
      expect(api.calls("applyQuillsMacro")).toHaveLength(1),
    );
    expect(
      await view.findByRole("option", { name: /Billing refund/ }),
    ).toBeVisible();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(box).toHaveValue(refund.body);
    expect(api.calls("replyQuillsConversation")).toHaveLength(1);
  });

  it("waits for a pending library refresh before applying previewed actions", async () => {
    const { api, box, view } = await chooseRefund();
    let finish = () => {};
    let refresh = () => {};
    api.defer(({ resolve }) => {
      finish = () => resolve(replyConversationFixture.ok());
    });
    api.defer(({ resolve }) => {
      refresh = () => resolve(listMacrosFixture.ok({ items: [] }));
    });
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    void view.queryClient.invalidateQueries({
      queryKey: listMacrosKey(
        {
          param: { workspaceId: "workspace_test_1" },
          query: { surface: "support" },
        },
        { kind: "user", id: "user_test_1" },
      ),
    });
    await vi.waitFor(() =>
      expect(api.calls("listQuillsMacros")).toHaveLength(2),
    );
    finish();
    await vi.waitFor(() => expect(box).toHaveValue(""));
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    refresh();
    expect(
      await view.findByText(/macro changed before its actions could run/),
    ).toBeVisible();
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
  });

  it("does not keep actions for replacement text typed during a failed send", async () => {
    const { api, box, view } = await chooseRefund();
    let fail = () => {};
    api.defer(({ resolve }) => {
      fail = () => resolve(replyConversationFixture.problem(403).body, 403);
    });
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    fill("Reply to Grace…", "");
    fill("Reply to Grace…", "A separate question.");
    fail();
    expect(await view.findByRole("alert")).toBeVisible();
    expect(box).toHaveValue("A separate question.");
    expect(view.queryByText("Close conversation")).toBeNull();
    api.reply(replyConversationFixture.ok());
    press("Send to customer");
    await vi.waitFor(() => expect(box).toHaveValue(""));
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
  });

  it("does not execute actions changed by a teammate during reply delivery", async () => {
    const { api, box, view } = await chooseRefund();
    let finish = () => {};
    api.defer(({ resolve }) => {
      finish = () => resolve(replyConversationFixture.ok());
    });
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("replyQuillsConversation")).toHaveLength(1),
    );
    const key = listMacrosKey(
      {
        param: { workspaceId: "workspace_test_1" },
        query: { surface: "support" },
      },
      { kind: "user", id: "user_test_1" },
    );
    act(() => {
      view.queryClient.setQueryData(
        key,
        listMacrosFixture.ok({
          items: [
            {
              ...refund,
              actions: [{ type: "set_priority", priority: "urgent" }],
            },
          ],
        }),
      );
    });
    expect(await view.findByText(/This macro changed/)).toBeVisible();
    finish();
    await vi.waitFor(() => expect(box).toHaveValue(""));
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    expect(
      await view.findByText(/macro changed before its actions could run/),
    ).toBeVisible();
  });

  it("keeps the draft after a failed reply and applies once on a successful retry", async () => {
    const { api, box, view } = await chooseRefund();
    api.reply(replyConversationFixture.problem(403).body, 403);
    press("Send to customer");
    expect(await view.findByRole("alert")).toBeVisible();
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    expect(box).toHaveValue(refund.body);
    expect(view.getByText("Close conversation")).toBeVisible();
    api.reply(replyConversationFixture.ok());
    api.reply(applyMacroFixture.ok({ applied: ["Closed"] }));
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("applyQuillsMacro")).toHaveLength(1),
    );
    expect(api.calls("replyQuillsConversation")).toHaveLength(2);
    expect(box).toHaveValue("");
  });

  it("previews immediate actions and applies once when a scheduled reply is accepted", async () => {
    const { api, view } = await chooseRefund();
    const { message } = replyConversationFixture.ok();
    api.reply(
      replyConversationFixture.ok({
        message: { ...message, sendStatus: "scheduled" },
      }),
    );
    api.reply(applyMacroFixture.ok({ applied: ["Closed"] }));
    press("Schedule send");
    expect(
      await view.findByText(/Macro actions run when you schedule/),
    ).toBeVisible();
    fireEvent.click(view.getByRole("menuitem", { name: "In 1 hour" }));
    await vi.waitFor(() =>
      expect(api.calls("applyQuillsMacro")).toHaveLength(1),
    );
    expect(await api.calls("replyQuillsConversation")[0]!.json()).toMatchObject(
      {
        content: refund.body,
        scheduledAt: expect.any(String),
      },
    );
  });

  it("drops actions when switching to a note without losing the text", async () => {
    const { api, view } = await chooseRefund();
    fireEvent.click(view.getByRole("tab", { name: "Internal note" }));
    expect(view.getByLabelText("Write a note for the team…")).toHaveValue(
      refund.body,
    );
    expect(view.queryByText("Close conversation")).toBeNull();
    expect(view.queryByRole("button", { name: "Macros" })).toBeNull();
    api.reply(addConversationNoteFixture.ok());
    press("Add note");
    await vi.waitFor(() =>
      expect(view.getByLabelText("Write a note for the team…")).toHaveValue(""),
    );
    expect(api.calls("addQuillsConversationNote")).toHaveLength(1);
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
  });

  it("can remove all pending actions while preserving the inserted reply", async () => {
    const { api, box } = await chooseRefund();
    press("Remove all macro actions");
    expect(box).toHaveValue(refund.body);
    api.reply(replyConversationFixture.ok());
    press("Send to customer");
    await vi.waitFor(() => expect(box).toHaveValue(""));
    expect(api.calls("applyQuillsMacro")).toHaveLength(0);
    expect(await api.calls("replyQuillsConversation")[0]!.json()).toEqual({
      content: refund.body,
      followUpActions: [],
    });
  });

  it("never resends a reply after the macro fails and does not arm the next message", async () => {
    const { api, box, view } = await chooseRefund();
    api.reply(replyConversationFixture.ok());
    api.reply(applyMacroFixture.problem(403).body, 403);
    press("Send to customer");
    expect(
      await view.findByText(/Reply sent.*could not be confirmed/),
    ).toBeVisible();
    expect(view.getByRole("alert")).toBeVisible();
    expect(api.calls("replyQuillsConversation")).toHaveLength(1);
    expect(box).toHaveValue("");
    api.reply(replyConversationFixture.ok());
    fill("Reply to Grace…", "Anything else?");
    press("Send to customer");
    await vi.waitFor(() => expect(box).toHaveValue(""));
    expect(api.calls("replyQuillsConversation")).toHaveLength(2);
    expect(api.calls("applyQuillsMacro")).toHaveLength(1);
  });

  it("reports skipped targets without putting a sent reply back in the draft", async () => {
    const { api, box, view } = await chooseRefund();
    api.reply(replyConversationFixture.ok());
    api.reply(applyMacroFixture.ok({ applied: [] }));
    press("Send to customer");
    expect(await view.findByText(/Some actions were skipped/)).toBeVisible();
    expect(box).toHaveValue("");
    expect(api.calls("applyQuillsMacro")).toHaveLength(1);
  });

  it("sends both bodies and applies just the last chosen macro", async () => {
    const api = mockApi();
    api.reply(getReplyFollowUpsFixture.ok());
    const second = createMacroFixture.ok({
      id: "macro_next",
      name: "Next steps",
      body: "See you soon.",
    });
    api.reply(listMacrosFixture.ok({ items: [refund, second] }));
    api.reply(sendConversationTypingFixture.ok());
    const view = render(composer);
    const box = view.getByLabelText("Reply to Grace…");
    fill("Reply to Grace…", "/ref");
    fireEvent.click(
      await view.findByRole("option", { name: /Billing refund/ }),
    );
    fill("Reply to Grace…", refund.body + " /next");
    fireEvent.click(await view.findByRole("option", { name: /Next steps/ }));
    expect(view.queryByText("Close conversation")).toBeNull();
    expect(box).toHaveValue(refund.body + " " + second.body);
    api.reply(replyConversationFixture.ok());
    api.reply(applyMacroFixture.ok());
    press("Send to customer");
    await vi.waitFor(() =>
      expect(api.calls("applyQuillsMacro")).toHaveLength(1),
    );
    expect(api.calls("applyQuillsMacro")[0]?.url).toContain("macro_next/apply");
  });
});
