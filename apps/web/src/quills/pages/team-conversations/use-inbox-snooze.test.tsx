import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { useInboxSnooze } from "./use-inbox-snooze";
import type { Conversation } from "./conversation-list";

const row = getConversationFixture.ok({ id: "conversation_test_1" });
const other = getConversationFixture.ok({ id: "conversation_test_2" });

function RowActions({ rows }: { rows: Conversation[] }) {
  const snooze = useInboxSnooze(undefined, false, rows);
  return (
    <>
      <button
        type="button"
        disabled={!snooze.open}
        onClick={() => snooze.open?.(row)}
      >
        Pick time
      </button>
      {snooze.panel}
    </>
  );
}

it("closes a stale row picker when the row disappears or the workspace changes", async () => {
  const api = mockApi();
  const view = renderComponent(teamElement(<RowActions rows={[row, other]} />));
  fireEvent.click(view.getByRole("button", { name: "Pick time" }));
  expect(await view.findByRole("dialog")).toBeVisible();
  view.rerender(teamElement(<RowActions rows={[other]} />));
  expect(view.queryByRole("dialog")).toBeNull();
  view.rerender(teamElement(<RowActions rows={[row]} />));
  expect(view.queryByRole("dialog")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Pick time" }));
  expect(await view.findByRole("dialog")).toBeVisible();
  view.rerender(
    teamElement(<RowActions rows={[row]} />, {}, "workspace_test_2"),
  );
  expect(view.queryByRole("dialog")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});

it("disables updates without permission and targets the selected row after sorting", async () => {
  const api = mockApi();
  api.reply(row);
  const element = <RowActions rows={[row, other]} />;
  const view = renderComponent(teamElement(element, { update: false }));
  expect(view.getByRole("button", { name: "Pick time" })).toBeDisabled();
  view.rerender(teamElement(element));
  fireEvent.click(view.getByRole("button", { name: "Pick time" }));
  view.rerender(teamElement(<RowActions rows={[other, row]} />));
  fireEvent.click(
    await view.findByRole("button", { name: /Tomorrow morning/ }),
  );
  await waitFor(() =>
    expect(api.calls("snoozeQuillsConversation")).toHaveLength(1),
  );
  expect(api.calls()[0]?.url).toContain(
    "/workspace_test_1/conversations/conversation_test_1/snooze",
  );
  expect(view.queryByRole("dialog")).toBeNull();
});
