import { describe, expect, it } from "vite-plus/test";
import { blocksToGraph, graphToBlocks, type RuleGraph } from "./graph-builder";

const refund: RuleGraph = {
  triggerId: "start",
  blocks: [
    {
      id: "match",
      type: "condition",
      condition: { field: "message.body", op: "contains", value: "refund" },
    },
    { id: "tag", type: "action", action: { type: "add_tag", tagId: "refund" } },
    {
      id: "team",
      type: "action",
      action: { type: "assign_team", teamId: "billing" },
    },
  ],
};

describe("structured workflow graphs", () => {
  it("connects the trigger to a condition and both actions in order", () => {
    const graph = blocksToGraph(refund);
    expect(graph.edges).toEqual([
      { from: "start", to: "match" },
      { from: "match", to: "tag" },
      { from: "tag", to: "team" },
    ]);
    expect(
      graphToBlocks({ ...graph, nodes: [...graph.nodes].reverse() }),
    ).toEqual(refund);
    expect(blocksToGraph(graphToBlocks(graph)!)).toEqual(graph);
  });
  it("keeps path order, empty ends and mixed nested groups with typed values", () => {
    const rule: RuleGraph = {
      triggerId: "t",
      blocks: [
        {
          id: "check",
          type: "branch",
          paths: [
            {
              key: "if",
              condition: {
                all: [
                  { field: "conversation.attr.vip", op: "eq", value: false },
                ],
                any: [
                  {
                    all: [
                      { field: "conversation.attr.price", op: "gte", value: 0 },
                      {
                        field: "conversation.tags",
                        op: "includes_any",
                        values: ["a", "b"],
                      },
                    ],
                  },
                ],
              },
              blocks: refund.blocks,
            },
            {
              key: "otherwise",
              condition: { all: [] },
              blocks: [
                {
                  id: "inner",
                  type: "branch",
                  paths: [
                    {
                      key: "stop",
                      condition: { field: "conversation.team", op: "is_empty" },
                      blocks: [],
                    },
                    {
                      key: "last",
                      condition: {},
                      blocks: [
                        {
                          id: "end",
                          type: "action",
                          action: { type: "close" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const graph = blocksToGraph(rule);
    expect(graph.edges).toContainEqual({
      from: "check",
      branch: "if",
      to: "match",
    });
    expect(graph.edges).toContainEqual({
      from: "inner",
      branch: "last",
      to: "end",
    });
    expect(graph.edges.some((edge) => edge.branch === "stop")).toBe(false);
    expect(graphToBlocks(graph)).toEqual(rule);
  });
  it("protects cycles, ambiguous edges, bad references and unsupported imports from lossy edits", () => {
    const graph = blocksToGraph(refund);
    for (const edge of [
      { from: "team", to: "tag" },
      { from: "match", to: "team" },
      { from: "team", to: "missing" },
      { from: "team", to: "tag", branch: "nope" },
    ]) {
      expect(
        graphToBlocks({ ...graph, edges: [...graph.edges, edge] }),
      ).toBeNull();
    }
    expect(graphToBlocks({ ...graph, edges: [] })).toBeNull();
    expect(
      graphToBlocks({
        ...graph,
        nodes: [...graph.nodes, { id: "extra", type: "trigger" }],
      }),
    ).toBeNull();
    expect(
      graphToBlocks({
        ...graph,
        nodes: [...graph.nodes, { id: "new", type: "future" }],
      }),
    ).toBeNull();
    expect(graphToBlocks({ nodes: [], edges: [] })).toBeNull();
    expect(() =>
      blocksToGraph({
        ...refund,
        blocks: [...refund.blocks, ...refund.blocks],
      }),
    ).toThrow(/Duplicate/);
  });
  it("does not encode a silent fallthrough after a branch", () => {
    expect(() =>
      blocksToGraph({
        ...refund,
        blocks: [{ id: "switch", type: "branch", paths: [] }, ...refund.blocks],
      }),
    ).toThrow(/Unreachable/);
  });
});
