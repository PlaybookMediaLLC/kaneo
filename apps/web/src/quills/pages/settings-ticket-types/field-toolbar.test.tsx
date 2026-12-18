import { FieldToolbar } from "./field-toolbar";
import { newField } from "./ticket-form";
import { press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { it, vi, expect } from "vite-plus/test";
it("disables invalid moves and removes on request", async () => {
  const remove = vi.fn();
  const v = renderComponent(
    <FieldToolbar
      field={newField(0)}
      index={0}
      total={1}
      change={vi.fn()}
      remove={remove}
      move={vi.fn()}
    />,
  );
  expect(v.getByRole("button", { name: "Move up" })).toBeDisabled();
  press("Remove field");
  expect(remove).toHaveBeenCalledOnce();
});
