import { expect, it, vi } from "vite-plus/test";
import { choose } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { ConditionRow } from "./condition-row";
import { ruleOptions } from "./rule-options";

it("resets a text comparison when selecting tags and clears values for presence checks", async () => {
  const onChange = vi.fn();
  const props = { onChange, options: ruleOptions(), links: false };
  const view = renderComponent(
    <ConditionRow
      {...props}
      rule={{ field: "message.body", op: "contains", value: "word" }}
    />,
  );
  await choose("Field", "Conversation tags");
  expect(onChange).toHaveBeenCalledWith({
    field: "conversation.tags",
    op: "includes_any",
    values: [],
  });
  await choose("Operator", "Is empty");
  expect(onChange).toHaveBeenLastCalledWith({
    field: "message.body",
    op: "is_empty",
  });
  view.rerender(
    <ConditionRow
      {...props}
      rule={{ field: "message.body", op: "is_empty" }}
    />,
  );
  expect(view.queryByLabelText("Value")).toBeNull();
});
