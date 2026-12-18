import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowDagEditor } from "./workflow-dag-editor";
import { createInitialGraph } from "./workflow-types";

describe("WorkflowDagEditor", () => {
  it("adds a new action node connected from the selected trigger", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <WorkflowDagEditor
        graph={createInitialGraph()}
        triggerType="message.created"
        options={{ teammates: [], teams: [], tags: [] }}
        readOnly={false}
        onChange={onChange}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Add action" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        nodes: expect.arrayContaining([
          expect.objectContaining({ id: "trigger", type: "trigger" }),
          expect.objectContaining({ id: "action-1", type: "action" }),
        ]),
        edges: [{ from: "trigger", to: "action-1" }],
      }),
    );
  });
});
