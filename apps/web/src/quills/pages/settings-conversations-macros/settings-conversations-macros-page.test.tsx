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
});
