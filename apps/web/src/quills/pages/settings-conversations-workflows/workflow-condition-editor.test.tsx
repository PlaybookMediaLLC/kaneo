import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowConditionEditor } from "./workflow-condition-editor";
import { createDefaultCondition } from "./workflow-types";

describe("WorkflowConditionEditor", () => {
  it("updates comparison value and allows adding rules in 'all' mode", () => {
    const onChange = vi.fn();
    const condition = { ...createDefaultCondition(), mode: "all" as const };
    const view = renderComponent(
      <WorkflowConditionEditor condition={condition} onChange={onChange} />,
    );
    fireEvent.change(view.getByLabelText("Value"), {
      target: { value: "closed" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        rules: [expect.objectContaining({ value: "closed" })],
      }),
    );
    fireEvent.click(view.getByRole("button", { name: "Add rule" }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        rules: expect.arrayContaining([expect.any(Object), expect.any(Object)]),
      }),
    );
  });
});
