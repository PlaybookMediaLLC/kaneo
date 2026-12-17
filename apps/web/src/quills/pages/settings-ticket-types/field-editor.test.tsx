import { FieldEditor } from "./field-editor";
import { newField } from "./ticket-form";
import { renderComponent } from "../../test/render";
import { fireEvent } from "@testing-library/react";
import { it, vi, expect } from "vite-plus/test";
it("moves a focused field with Alt+Up", async () => {
  const move = vi.fn();
  const v = renderComponent(
    <FieldEditor
      field={newField(1)}
      index={1}
      total={2}
      change={vi.fn()}
      remove={vi.fn()}
      move={move}
    />,
  );
  fireEvent.keyDown(v.getByLabelText("Field label"), {
    altKey: true,
    key: "ArrowUp",
  });
  expect(move).toHaveBeenCalledWith(1, 0);
});
