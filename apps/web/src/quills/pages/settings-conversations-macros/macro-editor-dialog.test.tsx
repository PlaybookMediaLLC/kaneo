import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { MacroEditorDialog } from "./macro-editor-dialog";

const options = { teammates: [], teams: [], tags: [] };

describe("MacroEditorDialog", () => {
  it("validates missing fields and submits valid payload with inserted variable", async () => {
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
    fireEvent.click(view.getByRole("button", { name: "{firstName}" }));
    fireEvent.click(view.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Greeting",
        body: "Hello {firstName}",
        scope: "support",
        actions: [],
      }),
    );
  });
});
