import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createMacroFixture } from "../../api/team/create-macro.fixture";
import { listConversationTagsFixture } from "../../api/team/list-conversation-tags.fixture";
import { listMacrosFixture } from "../../api/team/list-macros.fixture";
import { listPrincipalsFixture } from "../../api/team/list-principals.fixture";
import { listTeamsFixture } from "../../api/team/list-teams.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsMacrosPage } from "./settings-conversations-macros-page";

const resetMacro = createMacroFixture.ok({
  id: "macro_1",
  name: "Password reset",
  body: "Hi {firstName}, click reset password.",
  scope: "support",
  actions: [{ type: "close" }],
});

let api: ReturnType<typeof mockApi>;
const replySupportReads = (items = [resetMacro]) => {
  api = mockApi();
  api.reply(listMacrosFixture.ok({ items }));
  api.reply(listPrincipalsFixture.ok());
  api.reply(listTeamsFixture.ok());
  api.reply(listConversationTagsFixture.ok());
};

describe("SettingsConversationsMacrosPage", () => {
  describePageContract(meta, SettingsConversationsMacrosPage, {
    loading: {
      prepare: () => {
        const m = mockApi();
        m.defer(() => undefined);
        m.defer(() => undefined);
        m.defer(() => undefined);
        m.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const m = mockApi();
        m.fail();
        m.reply(listPrincipalsFixture.ok());
        m.reply(listTeamsFixture.ok());
        m.reply(listConversationTagsFixture.ok());
      },
    },
    ready: {
      prepare: () => replySupportReads(),
      assert: async (view) => {
        expect(await view.findByText("Password reset")).toBeVisible();
        expect(view.getByText("Close conversation")).toBeVisible();
      },
    },
    done: {
      prepare: () => {
        replySupportReads();
        api.reply({ id: "macro_1" });
        api.reply(listMacrosFixture.ok({ items: [] }));
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("button", { name: "Password reset" }),
        );
        fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
        const dialog = await view.findByRole("alertdialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("deleteQuillsMacro")).toHaveLength(1),
        );
      },
    },
  });

  it("filters macros by search text and shows empty filtered state", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    expect(await view.findByText("Password reset")).toBeVisible();
    fireEvent.change(
      view.getByLabelText("Search macros by name or reply text..."),
      { target: { value: "nonexistent" } },
    );
    expect(view.getByText("No matching macros")).toBeVisible();
  });

  it("shows a delete denial in the confirmation dialog", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    fireEvent.click(await view.findByRole("button", { name: resetMacro.name }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
    const dialog = within(await view.findByRole("alertdialog"));
    api.reply({ message: "Forbidden" }, 403);
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    expect(await dialog.findByRole("alert")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  it("keeps unsaved text after a transient library refetch failure", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    await view.findByText(resetMacro.name);
    fireEvent.click(view.getByRole("button", { name: "New macro" }));
    fireEvent.change(await view.findByLabelText("Reply text"), {
      target: { value: "Draft" },
    });
    api.fail();
    await view.queryClient.invalidateQueries({
      predicate: (query) => query.queryKey.includes("listMacros"),
    });
    await waitFor(() => expect(api.calls("listQuillsMacros")).toHaveLength(2));
    await waitFor(() =>
      expect(view.getByRole("alert", { hidden: true })).toBeInTheDocument(),
    );
    expect(view.getByLabelText("Reply text")).toHaveValue("Draft");
  });

  it("creates a macro through the editor dialog", async () => {
    replySupportReads([]);
    const created = createMacroFixture.ok({
      id: "macro_2",
      name: "Refund guide",
      body: "Here is your refund.",
      scope: "support",
      actions: [],
    });
    api.reply(created);
    api.reply(listMacrosFixture.ok({ items: [created] }));
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "New macro" }));
    const dialog = await view.findByRole("dialog", { name: "Create macro" });
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Refund guide" },
    });
    fireEvent.change(within(dialog).getByLabelText("Reply text"), {
      target: { value: "Here is your refund." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => expect(api.calls("createQuillsMacro")).toHaveLength(1));
    expect(await view.findByText("Refund guide")).toBeVisible();
  });

  it("hides creation controls when user lacks manageSettings permission", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(await view.findByText("Password reset")).toBeVisible();
    expect(view.queryByRole("button", { name: "New macro" })).toBeNull();
    expect(
      view.getByText("You need settings permission to change these settings."),
    ).toBeVisible();
  });

  it("renames inline with a name-only patch and can cancel without a request", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    const rename = await view.findByRole("button", {
      name: "Rename Password reset",
    });
    fireEvent.click(rename);
    fireEvent.keyDown(view.getByLabelText("Name"), { key: "Escape" });
    expect(api.calls("updateQuillsMacro")).toHaveLength(0);
    fireEvent.click(
      view.getByRole("button", { name: "Rename Password reset" }),
    );
    const input = view.getByLabelText("Name");
    fireEvent.change(input, { target: { value: "  New password  " } });
    const updated = { ...resetMacro, name: "New password" };
    api.reply(updated);
    api.reply(listMacrosFixture.ok({ items: [updated] }));
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await view.findByText("New password")).toBeVisible();
    expect(await api.calls("updateQuillsMacro")[0]!.json()).toEqual({
      name: "New password",
    });
  });

  it("edits the body and actions in place and surfaces an authoritative denial", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta);
    fireEvent.click(await view.findByRole("button", { name: resetMacro.name }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Edit" }));
    const editor = within(
      await view.findByRole("dialog", { name: "Edit macro" }),
    );
    fireEvent.change(editor.getByLabelText("Reply text"), {
      target: { value: "Try again." },
    });
    fireEvent.click(editor.getByRole("button", { name: "Remove" }));
    api.reply({ message: "Forbidden" }, 403);
    fireEvent.click(editor.getByRole("button", { name: "Save" }));
    expect(await editor.findByRole("alert")).toBeVisible();
    expect(editor.getByLabelText("Reply text")).toHaveValue("Try again.");
    const updated = { ...resetMacro, body: "Try again.", actions: [] };
    api.reply(updated);
    api.reply(listMacrosFixture.ok({ items: [updated] }));
    fireEvent.click(editor.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    expect(await api.calls("updateQuillsMacro")[1]!.json()).toEqual({
      name: resetMacro.name,
      body: "Try again.",
      scope: "support",
      actions: [],
    });
    expect(view.getByText("Try again.")).toBeVisible();
  });

  it("never offers edit, rename or delete in viewer mode", async () => {
    replySupportReads();
    const view = renderPage(SettingsConversationsMacrosPage, meta, {
      permissions: {
        manageSettings: false,
        create: false,
        delete: false,
        update: false,
      },
    });
    expect(await view.findByText(resetMacro.name)).toBeVisible();
    expect(
      view.queryByRole("button", { name: /Password reset|New macro/ }),
    ).toBeNull();
    expect(api.calls("updateQuillsMacro")).toHaveLength(0);
    expect(api.calls("deleteQuillsMacro")).toHaveLength(0);
  });
});
