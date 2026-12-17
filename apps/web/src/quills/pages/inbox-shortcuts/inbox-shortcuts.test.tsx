import { fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../test/render";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { mockApi } from "../../test/mock-api";
import {
  ShortcutListener,
  useCommandPaletteStore,
  shortcutRegistry,
} from "../../ui/upstream";
import { InboxShortcuts } from "./inbox-shortcuts";
const item = getConversationFixture.ok({
  id: "conversation_test_1",
  subject: "Receipt",
  lastMessagePreview: "Could you resend it?",
});
function render(update = true) {
  const onOpen = vi.fn();
  const view = renderComponent(
    teamElement(
      <>
        <ShortcutListener />
        <textarea aria-label="Reply" />
        <InboxShortcuts onOpen={onOpen} item={item} />
      </>,
      { update },
    ),
  );
  return { ...view, onOpen };
}
it("opens searchable help from the active registry and releases commands on leaving", async () => {
  const view = render();
  fireEvent.keyDown(document.body, { key: "?", code: "Slash", shiftKey: true });
  const input = await view.findByLabelText("Search shortcuts");
  expect(view.getByText("Change conversation status")).toBeVisible();
  expect(view.getByText("G I")).toBeVisible();
  fireEvent.change(input, { target: { value: "priority" } });
  expect(view.getByText("Set priority")).toBeVisible();
  expect(view.queryByText("Change conversation status")).toBeNull();
  view.unmount();
  expect(useCommandPaletteStore.getState().inboxCommands).toBeUndefined();
  expect(
    shortcutRegistry
      .getListed()
      .some((row) => row.id.startsWith("quills-inbox-")),
  ).toBe(false);
});
it("ignores typing and composition, and previews without mutating or navigating", async () => {
  const view = render();
  for (const key of ["a", "s", "p", "l", "h", "x", " ", "?", "g", "i"]) {
    fireEvent.keyDown(view.getByLabelText("Reply"), { key });
    fireEvent.keyDown(document.body, { key, isComposing: true });
  }
  expect(view.queryByRole("dialog")).toBeNull();
  fireEvent.keyDown(document.body, { key: " ", code: "Space" });
  expect(await view.findByText("Could you resend it?")).toBeVisible();
  expect(view.onOpen).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole("button", { name: "Open conversation" }));
  expect(view.onOpen).toHaveBeenCalledWith(item.id);
});
it("sends a single scoped status action for the open thread", async () => {
  const api = mockApi();
  api.reply({
    count: 1,
    action: "close",
    firstId: item.id,
    changedIds: [item.id],
    failures: [],
  });
  const view = render();
  fireEvent.keyDown(document.body, { key: "s", code: "KeyS" });
  fireEvent.click(await view.findByText("Close"));
  await waitFor(() =>
    expect(api.calls("bulkQuillsUpdateConversations")).toHaveLength(1),
  );
  expect(await api.calls()[0]!.json()).toMatchObject({
    conversationIds: [item.id],
    action: { type: "close" },
  });
});
it("never publishes editing commands when update is denied", () => {
  const view = render(false);
  expect(
    useCommandPaletteStore
      .getState()
      .inboxCommands?.map((command) => command.shortcut),
  ).toEqual(["?", "G I", "SPACE"]);
  fireEvent.keyDown(document.body, { key: "a" });
  expect(view.queryByRole("dialog")).toBeNull();
});
