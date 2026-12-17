import { it, expect, vi } from "vite-plus/test";
import { fireEvent, waitFor } from "@testing-library/react";
import { renderComponent } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { fill, press } from "../../test/actions";
import { updateConversationViewFixture } from "../../api/team/update-conversation-view.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { SavedViewMenu } from "./saved-view-menu";
function menu(isPinned = false, write = true) {
  const api = mockApi();
  const removed = vi.fn();
  const saved = updateConversationViewFixture.ok({
    name: "Billing",
    isShared: true,
    isPinned,
  });
  const ui = renderComponent(
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws1",
        viewer: { kind: "user", id: "u1" },
        permissions: {
          read: true,
          update: write,
          delete: write,
          create: false,
          manageSettings: false,
        },
      }}
    >
      <SavedViewMenu view={saved} people={[]} onDeleted={removed} />
    </TeamRuntimeProvider>,
  );
  async function choose(name: string) {
    press("Actions for Billing");
    fireEvent.click(await ui.findByRole("menuitem", { name }));
  }
  return { api, ui, removed, choose, saved };
}
it.each([true, false])("changes only the viewer's pin %s", async (active) => {
  const { api, choose, saved } = menu(active);
  api.reply({ ...saved, isPinned: !active });
  await choose(active ? "Unpin view" : "Pin view");
  await waitFor(() =>
    expect(
      api.calls(
        active ? "unpinQuillsConversationView" : "pinQuillsConversationView",
      ),
    ).toHaveLength(1),
  );
});
it("confirms shared deletion before removing the pin and leaving", async () => {
  const { api, ui, choose, removed } = menu();
  await choose("Delete view");
  expect(await ui.findByRole("alertdialog")).toHaveTextContent(
    "everyone’s pins",
  );
  expect(api.calls()).toHaveLength(0);
  api.reply({ id: "id_test_1" });
  press("Delete view");
  await waitFor(() => expect(removed).toHaveBeenCalledTimes(1));
});
it("allows renaming shared views without changing someone else's sharing", async () => {
  const { api, ui, choose, saved } = menu();
  await choose("Rename view");
  await ui.findByLabelText("View name");
  expect(ui.queryByRole("checkbox")).toBeNull();
  fill("View name", "Sales");
  api.reply({ ...saved, name: "Sales" });
  press("Save view");
  await waitFor(() =>
    expect(api.calls("updateQuillsConversationView")).toHaveLength(1),
  );
  expect(await api.calls("updateQuillsConversationView")[0]!.json()).toEqual({
    name: "Sales",
  });
});
it("hides changes for read-only users", () =>
  expect(menu(false, false).ui.queryByRole("button")).toBeNull());
