import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { choose, press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { ConditionEditor } from "./condition-editor";
import { defaultComparison, ruleOptions } from "./rule-options";

it("adds a nested group and switches the outer group to any", async () => {
  const onChange = vi.fn();
  const rule = defaultComparison();
  renderComponent(
    <ConditionEditor
      condition={rule}
      options={ruleOptions()}
      links={false}
      onChange={onChange}
    />,
  );
  press("Group");
  expect(onChange).toHaveBeenCalledWith({ all: [rule, { any: [rule] }] });
  await choose("Condition structure", "Match any");
  expect(onChange).toHaveBeenLastCalledWith({ any: [rule] });
});
it("edits a nested condition without replacing the sibling group", () => {
  const onChange = vi.fn();
  const rule = defaultComparison();
  const view = renderComponent(
    <ConditionEditor
      condition={{ all: [rule], any: [{ all: [rule] }] }}
      options={ruleOptions()}
      links={false}
      onChange={onChange}
    />,
  );
  expect(view.getAllByRole("button", { name: "Group" })).toHaveLength(2);
  fireEvent.change(view.getAllByLabelText("Value")[1], {
    target: { value: "refund" },
  });
  expect(onChange).toHaveBeenCalledWith({
    all: [rule],
    any: [{ all: [{ ...rule, value: "refund" }] }],
  });
});
