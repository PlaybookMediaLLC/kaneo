import { describe, expect, it } from "vite-plus/test";
import {
  computeDagLayers,
  createInitialGraph,
  createNodeOfType,
  fromApiGraph,
  toApiGraph,
} from "./workflow-types";

describe("workflow-types", () => {
  it("round-trips a multi-node DAG graph with list, scalar, and no-value conditions", () => {
    const editable = fromApiGraph({
      nodes: [
        { id: "trigger", type: "trigger" },
        {
          id: "cond-1",
          type: "condition",
          condition: {
            all: [
              { field: "message.body", op: "contains_any", values: ["refund"] },
              { field: "conversation.attr.tier", op: "is_set" },
            ],
          },
        },
        {
          id: "branch-1",
          type: "branch",
          branches: [
            {
              key: "vip",
              condition: {
                field: "conversation.priority",
                op: "eq",
                value: "urgent",
              },
            },
          ],
        },
        {
          id: "act-1",
          type: "action",
          action: { type: "set_priority", priority: "urgent" },
        },
      ],
      edges: [
        { from: "trigger", to: "cond-1" },
        { from: "cond-1", to: "branch-1" },
        { from: "branch-1", to: "act-1", branch: "vip" },
      ],
    });

    const layers = computeDagLayers(editable);
    expect(layers.map((layer) => layer.map((n) => n.id))).toEqual([
      ["trigger"],
      ["cond-1"],
      ["branch-1"],
      ["act-1"],
    ]);

    const serialized = toApiGraph(editable);
    expect(serialized.nodes).toHaveLength(4);
    expect(serialized.edges).toEqual([
      { from: "trigger", to: "cond-1" },
      { from: "cond-1", to: "branch-1" },
      { from: "branch-1", to: "act-1", branch: "vip" },
    ]);
  });

  it("generates unique node IDs", () => {
    const graph = createInitialGraph();
    const first = createNodeOfType("action", graph.nodes);
    const second = createNodeOfType("action", [...graph.nodes, first]);
    expect(first.id).toBe("action-1");
    expect(second.id).toBe("action-2");
  });
});
