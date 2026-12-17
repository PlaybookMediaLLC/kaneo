import { fireEvent, waitFor } from "@testing-library/react";
import { it, expect } from "vite-plus/test";
import { press, fill } from "../../../test/actions";
import { threadActions } from "../thread-actions";
import { renderComponent } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
it("edits only a nonblank note and preserves the draft on access denial", async () => {
  const api = mockApi();
  const view = renderComponent(
    threadActions({ editedAt: "2026-01-01T00:00:00Z" }),
  );
  expect(view.getByText("Edited")).toBeVisible();
  press("Edit note");
  fill("Note text", "  ");
  expect(view.getByRole("button", { name: "Save changes" })).toBeDisabled();
  fill("Note text", " More context ");
  api.reply({ message: "Denied" }, 403);
  press("Save changes");
  expect(await view.findByRole("alert")).toBeVisible();
  expect(view.getByRole("textbox")).toHaveValue(" More context ");
  expect(await api.calls("updateQuillsConversationMessage")[0]!.json()).toEqual(
    { content: "More context" },
  );
});

it("focuses a note editor and returns to its trigger on Escape", async () => {
  const view = renderComponent(threadActions());
  press("Edit note");
  const input = view.getByRole("textbox");
  await waitFor(() => expect(input).toHaveFocus());
  fireEvent.keyDown(input, { key: "Escape", isComposing: true });
  expect(input).toHaveFocus();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(view.queryByRole("textbox")).toBeNull();
  expect(view.getByRole("button", { name: "Edit note" })).toHaveFocus();
});
