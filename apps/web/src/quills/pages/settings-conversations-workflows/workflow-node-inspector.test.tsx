import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowNodeInspector } from "./workflow-node-inspector";
import type { EditableGraph, EditableNode } from "./workflow-types";

describe("WorkflowNodeInspector", () => {
  it("removes outgoing edges and deletes the selected node", () => {
    const onRemoveEdge = vi.fn();
    const onDeleteNode = vi.fn();
    const trigger: EditableNode = { id: "trigger", type: "trigger" };
    const action: EditableNode = {
      id: "action-1",
      type: "action",
      action: { type: "close" },
    };
    const graph: EditableGraph = {
      nodes: [trigger, action],
      edges: [{ from: "trigger", to: "action-1" }],
    };
    const view = renderComponent(
      <WorkflowNodeInspector
        graph={graph}
        node={trigger}
        options={{ teammates: [], teams: [], tags: [] }}
        readOnly={false}
        onUpdateNode={vi.fn()}
        onDeleteNode={onDeleteNode}
        onAddEdge={vi.fn()}
        onRemoveEdge={onRemoveEdge}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Remove edge" }));
    expect(onRemoveEdge).toHaveBeenCalledWith({
      from: "trigger",
      to: "action-1",
    });
    fireEvent.click(view.getByRole("button", { name: "Delete step" }));
    expect(onDeleteNode).toHaveBeenCalledWith("trigger");
  });
});
