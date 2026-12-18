import { expect, it } from "vite-plus/test";
import type { Block } from "./graph-builder";
import { previewPath } from "./preview-path";
import { defaultComparison } from "./rule-options";

const blocks: Block[] = [
  { type: "condition", id: "first", condition: defaultComparison() },
  {
    type: "branch",
    id: "b",
    paths: [
      {
        key: "if",
        condition: defaultComparison(),
        blocks: [
          {
            id: "a",
            type: "action",
            action: { type: "add_tag", tagId: "one" },
          },
        ],
      },
      {
        key: "else",
        condition: { all: [] },
        blocks: [
          {
            id: "b2",
            type: "action",
            action: { type: "add_tag", tagId: "two" },
          },
        ],
      },
    ],
  },
];

it("uses action parameters and order to distinguish paths", () => {
  const path = previewPath(blocks, {
    status: "completed",
    actions: [{ tagId: "two", type: "add_tag" }],
  });
  expect(path.ambiguous).toBe(false);
  expect([...path.visited.keys()]).toEqual(["first", "b", "b2"]);
  expect(path.visited.get("b")).toBe("else");
});
it("marks the filter where an empty preview stopped", () => {
  const path = previewPath(blocks, { status: "halted", actions: [] });
  expect(path.stoppedAt).toBe("first");
  expect(path.visited.has("b")).toBe(false);
});
it("does not claim a path for duplicate outcomes or stale server actions", () => {
  const branch: Block = {
    type: "branch",
    id: "b",
    paths: [
      { key: "if", condition: defaultComparison(), blocks: [] },
      { key: "else", condition: {}, blocks: [] },
    ],
  };
  const path = previewPath([branch], { status: "completed", actions: [] });
  expect(path.ambiguous).toBe(true);
  expect(path.visited.get("b")).toBeUndefined();
  expect(
    previewPath(blocks, { status: "completed", actions: [{ type: "close" }] })
      .visited.size,
  ).toBe(0);
});
it("can halt after an action and distinguishes an unmatched branch from a matched empty end", () => {
  const branch: Block = {
    type: "branch",
    id: "b",
    paths: [{ key: "if", condition: defaultComparison(), blocks: [] }],
  };
  const rule: Block[] = [
    { id: "a", type: "action", action: { type: "close" } },
    branch,
  ];
  expect(
    previewPath(rule, { status: "halted", actions: [{ type: "close" }] })
      .stoppedAt,
  ).toBe("b");
  expect(
    previewPath(rule, {
      status: "completed",
      actions: [{ type: "close" }],
    }).visited.get("b"),
  ).toBe("if");
});
