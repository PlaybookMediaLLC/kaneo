import { it, expect } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderPage } from "../test/render";
import { mockApi } from "../test/mock-api";
import { meta } from "../pages/team-conversations/meta";
import { updateConversationViewFixture } from "../api/team/update-conversation-view.fixture";
import { usePinnedViews } from "./use-pinned-views";
import { PinnedViews } from "./pinned-views";
function Pins() {
  return <PinnedViews pins={usePinnedViews(true, true)} />;
}
it("links pinned counts, reorders by drag and exposes keyboard actions", async () => {
  const api = mockApi();
  const items = ["First", "Second", "Hidden"].map((name, i) => ({
    ...updateConversationViewFixture.ok({ id: name, name, isPinned: i < 2 }),
    conversationCount: i,
  }));
  api.reply({ items });
  const ui = renderPage(Pins, meta, { workspaceId: "pins-test" });
  const first = await ui.findByRole("link", { name: "First (0)" });
  expect(first).toHaveAttribute(
    "href",
    expect.stringContaining("savedView=First"),
  );
  expect(ui.queryByText("Hidden")).toBeNull();
  const map = new Map();
  const dataTransfer = {
    setData: (k: string, v: string) => map.set(k, v),
    getData: (k: string) => map.get(k),
  };
  fireEvent.dragStart(ui.getByTitle("Drag to reorder First"), { dataTransfer });
  fireEvent.drop(ui.getByText("Second"), { dataTransfer });
  expect(ui.getAllByRole("link")[0]).toHaveTextContent("Second");
  fireEvent.click(ui.getByLabelText("Pin options for Second"));
  fireEvent.click(
    await ui.findByRole("menuitem", { name: "Move Second down" }),
  );
  expect(ui.getAllByRole("link")[0]).toHaveTextContent("First");
});
