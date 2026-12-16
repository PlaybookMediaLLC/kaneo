import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { renderComponent } from "../../../test/render";
import { MacroListRow } from "./macro-list-row";

const sampleMacro = createMacroFixture.ok({
  id: "macro_1",
  name: "Welcome reply",
  body: "Thanks for reaching out!",
  scope: "both",
  actions: [{ type: "set_priority", priority: "high" }],
});

describe("MacroListRow", () => {
  it("restores focus after cancel and save, and keeps a failed rename editable", async () => {
    const onRename = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const view = renderComponent(
      <table>
        <tbody>
          <MacroListRow
            macro={sampleMacro}
            canManage
            onEdit={vi.fn()}
            onDelete={vi.fn()}
            onRename={onRename}
          />
        </tbody>
      </table>,
    );
    const rename = () =>
      view.getByRole("button", { name: "Rename Welcome reply" });
    const name = () => view.getByRole("textbox", { name: "Name" });
    fireEvent.click(rename());
    expect(name()).toHaveFocus();
    fireEvent.keyDown(name(), { key: "Escape" });
    await waitFor(() => expect(rename()).toHaveFocus());
    fireEvent.click(rename());
    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(rename()).toHaveFocus());
    fireEvent.click(rename());
    fireEvent.change(name(), { target: { value: "Welcome back" } });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(name()).not.toHaveAttribute("readonly"));
    expect(name()).toHaveFocus();
    expect(name()).toHaveValue("Welcome back");
    fireEvent.keyDown(name(), { key: "Enter" });
    await waitFor(() => expect(rename()).toHaveFocus());
    expect(onRename).toHaveBeenCalledTimes(2);
  });

  it("renders macro scope, body, actions, and triggers edit/delete callbacks", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const view = renderComponent(
      <table>
        <tbody>
          <MacroListRow
            macro={sampleMacro}
            canManage
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </tbody>
      </table>,
    );
    expect(view.getByText("Welcome reply")).toBeVisible();
    expect(view.getByText("Support & Feedback")).toBeVisible();
    expect(view.getByText("Set priority")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: "Welcome reply" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(sampleMacro);
  });

  it("hides action menu when canManage is false", () => {
    const view = renderComponent(
      <table>
        <tbody>
          <MacroListRow
            macro={sampleMacro}
            canManage={false}
            onEdit={vi.fn()}
            onDelete={vi.fn()}
          />
        </tbody>
      </table>,
    );
    expect(view.queryByRole("button", { name: "Welcome reply" })).toBeNull();
  });
});
