import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { choose, press } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { ConditionValue } from "./condition-value";
import { ruleOptions, type Attribute } from "./rule-options";

it("writes tag IDs and preserves other selections", async () => {
  const onChange = vi.fn();
  const options = {
    ...ruleOptions(),
    tags: [
      { id: "r", label: "Refund" },
      { id: "b", label: "Billing" },
    ],
  };
  const rule = {
    field: "conversation.tags",
    op: "includes_any" as const,
    values: ["r"],
  };
  const view = renderComponent(
    <ConditionValue options={options} rule={rule} onChange={onChange} />,
  );
  press("Value");
  fireEvent.click(
    await view.findByRole("menuitemcheckbox", { name: "Billing" }),
  );
  expect(onChange).toHaveBeenCalledWith({ ...rule, values: ["r", "b"] });
});
it("keeps false as a boolean and zero as a number", async () => {
  const onChange = vi.fn();
  const options = {
    ...ruleOptions(),
    attributes: [
      { key: "vip", fieldType: "checkbox" },
      { key: "age", fieldType: "number" },
    ] as Attribute[],
  };
  const view = renderComponent(
    <ConditionValue
      options={options}
      rule={{ field: "conversation.attr.vip", op: "eq" }}
      onChange={onChange}
    />,
  );
  await choose("Value", "No");
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ value: false }),
  );
  view.rerender(
    <ConditionValue
      options={options}
      rule={{ field: "conversation.attr.age", op: "gte" }}
      onChange={onChange}
    />,
  );
  fireEvent.change(view.getByRole("spinbutton"), { target: { value: "0" } });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ value: 0 }),
  );
});

it("preserves untouched keywords on blur and parses comma separators before save", () => {
  const onChange = vi.fn();
  const rule = {
    field: "message.body",
    op: "contains_any" as const,
    values: ["refund", "existing term"],
  };
  const view = renderComponent(
    <ConditionValue rule={rule} onChange={onChange} options={ruleOptions()} />,
  );
  const input = view.getByRole("textbox");
  fireEvent.blur(input);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "refund, chargeback" } });
  expect(onChange).toHaveBeenCalledWith({
    ...rule,
    values: ["refund", "chargeback"],
  });
});
