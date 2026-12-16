import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { RuleCommands } from "./rule-commands";

it("exposes enabled commands, filters by label and runs the selected action", async () => {
  const onSelect = vi.fn();
  const view = renderComponent(
    <RuleCommands
      actions={[
        { id: "new", label: "New rule", shortcut: "n", onSelect },
        {
          id: "remove",
          label: "Delete rule",
          shortcut: "d",
          onSelect,
          disabled: true,
        },
      ]}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Rule commands" }));
  const input = await view.findByRole("combobox");
  expect(view.queryByText("Delete rule")).toBeNull();
  fireEvent.change(input, { target: { value: "new" } });
  fireEvent.click(view.getByRole("option", { name: /New rule/ }));
  expect(onSelect).toHaveBeenCalledOnce();
});
