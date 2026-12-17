import { it, expect } from "vite-plus/test";
import { press, fill } from "../../../test/actions";
import { renderActions } from "./thread-actions.fixture";
it("edits only a nonblank note and preserves the draft on access denial", async () => {
  const { view, api } = renderActions({ editedAt: "2026-01-01T00:00:00Z" });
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
