import { fireEvent } from "@testing-library/react";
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
  it("renders macro scope, body, actions, and triggers edit/delete callbacks", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const view = renderComponent(
      <MacroListRow
        macro={sampleMacro}
        canManage
        onEdit={onEdit}
        onDelete={onDelete}
      />,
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
      <MacroListRow
        macro={sampleMacro}
        canManage={false}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(view.queryByRole("button", { name: "Welcome reply" })).toBeNull();
  });
});
