import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowDagCanvas } from "./workflow-dag-canvas";
import type { EditableGraph } from "./workflow-types";

describe("WorkflowDagCanvas", () => {
  it("renders DAG nodes and notifies onSelect when a node is clicked", () => {
    const onSelect = vi.fn();
    const graph: EditableGraph = {
      nodes: [
        { id: "trigger", type: "trigger" },
        { id: "action-1", type: "action", action: { type: "close" } },
      ],
      edges: [{ from: "trigger", to: "action-1" }],
    };
    const view = renderComponent(
      <WorkflowDagCanvas
        graph={graph}
        triggerType="message.created"
        selectedId="trigger"
        onSelect={onSelect}
      />,
    );
    expect(view.getByText("Message created")).toBeVisible();
    expect(view.getByText("Close conversation")).toBeVisible();
    fireEvent.click(view.getByRole("button", { name: /action-1/i }));
    expect(onSelect).toHaveBeenCalledWith("action-1");
  });
});
