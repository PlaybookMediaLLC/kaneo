import { it, expect } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderPage } from "../test/render";
import { mockApi } from "../test/mock-api";
import { meta } from "../pages/team-conversations/meta";
import { updateConversationViewFixture } from "../api/team/update-conversation-view.fixture";
import { usePinnedViews } from "./use-pinned-views";

function Home() {
  const { home, items, choose } = usePinnedViews(true, true);
  return (
    <button type="button" onClick={() => choose(items[0]?.id ?? null)}>
      {home ?? items[0]?.name ?? "none"}
    </button>
  );
}
it("keeps home personal and ignores a pin that no longer exists", async () => {
  const api = mockApi();
  api.reply({
    items: [
      updateConversationViewFixture.ok({
        id: "home",
        name: "Priority",
        isPinned: true,
      }),
    ],
  });
  const ui = renderPage(Home, meta, { workspaceId: "home-test" });
  fireEvent.click(await ui.findByText("Priority"));
  expect(ui.getByText("home")).toBeVisible();
  ui.unmount();
  api.reply({
    items: [
      updateConversationViewFixture.ok({
        id: "other",
        name: "New",
        isPinned: true,
      }),
    ],
  });
  const back = renderPage(Home, meta, { workspaceId: "home-test" });
  expect(await back.findByText("New")).toBeVisible();
});
it("does not fetch saved views for a reader without access", () => {
  const api = mockApi();
  const ui = renderPage(Home, meta, { permissions: { read: false } });
  expect(ui.getByText("none")).toBeVisible();
  expect(api.calls()).toHaveLength(0);
});
