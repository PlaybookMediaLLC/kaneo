import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { renderComponent } from "../../../test/render";
import { MacroDialogs } from "./macro-dialogs";

describe("MacroDialogs", () => {
  it("confirms deleting a macro", async () => {
    const onConfirmDelete = vi.fn(async () => undefined);
    const macro = createMacroFixture.ok({ id: "m_1", name: "Refund steps" });
    const view = renderComponent(
      <MacroDialogs
        editorOpen={false}
        editing={null}
        deleting={macro}
        options={{ teammates: [], teams: [], tags: [] }}
        saving={false}
        deletingPending={false}
        onEditorOpenChange={vi.fn()}
        onCloseDelete={vi.fn()}
        onSubmit={vi.fn(async () => undefined)}
        onConfirmDelete={onConfirmDelete}
      />,
    );
    expect(view.getByText("Delete macro?")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onConfirmDelete).toHaveBeenCalledTimes(1));
  });
});
