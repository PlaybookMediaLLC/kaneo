import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { choose } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { MacroEditorDialog } from "./macro-editor-dialog";

const options = { teammates: [], teams: [], tags: [] };

describe("MacroEditorDialog", () => {
  it("locks the editor while saving so it cannot dismiss a newer draft", async () => {
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <MacroEditorDialog
        open
        macro={null}
        options={options}
        saving
        onOpenChange={onOpenChange}
        onSubmit={vi.fn()}
      />,
    );
    const dialog = await view.findByRole("dialog");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(view.getByLabelText("Name").closest("[inert]")).not.toBeNull();
    expect(view.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("validates missing fields and offers variable insertion only for feedback", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <MacroEditorDialog
        open
        macro={null}
        options={options}
        saving={false}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    expect(await view.findByRole("alert")).toHaveTextContent(
      "Enter a macro name",
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(view.getByLabelText("Name"), {
      target: { value: "Greeting" },
    });
    fireEvent.change(view.getByLabelText("Reply text"), {
      target: { value: "Hello " },
    });
    expect(view.queryByRole("button", { name: "{firstName}" })).toBeNull();
    await choose("Where this macro appears", "Feedback");
    fireEvent.click(view.getByRole("button", { name: "{firstName}" }));
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Greeting",
        body: "Hello {firstName}",
        scope: "feedback",
        actions: [],
      }),
    );
  });
});
