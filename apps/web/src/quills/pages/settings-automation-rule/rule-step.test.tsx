import { fireEvent, within } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import type { Block } from "./graph-builder";
import { RuleStep } from "./rule-step";

it("protects nested branches from accidental deletion", async () => {
  const onChange = vi.fn();
  const block: Block = {
    type: "branch",
    id: "b",
    paths: [
      {
        key: "else",
        condition: {},
        blocks: [{ id: "a", type: "action", action: { type: "close" } }],
      },
    ],
  };
  const view = renderComponent(
    <ol>
      <RuleStep block={block} index={0} blocks={[block]} onChange={onChange}>
        {null}
      </RuleStep>
    </ol>,
  );
  fireEvent.click(view.getByRole("button", { name: "Options for step 1" }));
  fireEvent.click(await view.findByRole("menuitem", { name: "Delete step" }));
  const dialog = await view.findByRole("alertdialog");
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete step" }));
  expect(onChange).toHaveBeenCalledWith([]);
});
