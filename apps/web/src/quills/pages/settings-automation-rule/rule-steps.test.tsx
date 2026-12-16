import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import type { Block } from "./graph-builder";
import { previewPath } from "./preview-path";
import { createBlock } from "./rule-draft";
import { defaultComparison, ruleOptions } from "./rule-options";
import { RuleSteps } from "./rule-steps";

const blocks: Block[] = [
  {
    id: "b",
    type: "branch",
    paths: [
      { key: "match", condition: defaultComparison(), blocks: [] },
      {
        key: "fallback",
        condition: {},
        blocks: [{ type: "action", id: "a", action: { type: "close" } }],
      },
    ],
  },
];
const props = {
  blocks,
  options: ruleOptions(),
  links: false,
  errors: new Map(),
  atLimit: false,
  makeBlock: (type: Block["type"]) =>
    createBlock(type, { nodes: [], edges: [] }),
};

it("adds inside a path without creating a continuation after the branch", () => {
  const onChange = vi.fn();
  const view = renderComponent(<RuleSteps {...props} onChange={onChange} />);
  const buttons = view.getAllByRole("button", { name: "Add action" });
  expect(buttons).toHaveLength(2);
  fireEvent.click(buttons[0]);
  expect(onChange.mock.calls[0][0]).toMatchObject([
    {
      type: "branch",
      paths: [
        { key: "match", blocks: [{ type: "action" }] },
        { key: "fallback", blocks: [{ id: "a" }] },
      ],
    },
  ]);
});
it("shows the matched fallback and hides edits for a live rule", () => {
  const preview = previewPath(blocks, {
    status: "completed",
    actions: [{ type: "close" }],
  });
  const view = renderComponent(<RuleSteps {...props} preview={preview} />);
  expect(view.getByText("Matched path")).toHaveTextContent("Matched path");
  expect(view.getByText("Else")).toHaveTextContent("Matched path");
  expect(view.queryByRole("button")).toBeNull();
});
