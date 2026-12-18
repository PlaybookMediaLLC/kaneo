import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { WorkflowActionEditor } from "./workflow-action-editor";

describe("WorkflowActionEditor", () => {
  it("updates snooze duration in minutes and converts to seconds", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <WorkflowActionEditor
        action={{ type: "snooze", seconds: 3600 }}
        options={{ teammates: [], teams: [], tags: [] }}
        onChange={onChange}
      />,
    );
    fireEvent.change(view.getByLabelText("Snooze duration (Minutes)"), {
      target: { value: "10" },
    });
    expect(onChange).toHaveBeenCalledWith({ type: "snooze", seconds: 600 });
  });
});
