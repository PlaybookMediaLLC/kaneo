import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ToolPicker } from "./tool-picker";

describe("ToolPicker", () => {
  it("shows empty notice when no tools are available", () => {
    const view = renderComponent(
      <ToolPicker
        builtinTools={[]}
        connectorTools={[]}
        selected={[]}
        onChange={vi.fn()}
      />,
    );

    expect(
      view.getByText("No write tools discovered yet."),
    ).toBeInTheDocument();
  });

  it("adds and removes selected tool names across groups", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <ToolPicker
        builtinTools={[
          {
            name: "issue_refund",
            label: "issue_refund",
            description: "Issue a refund",
            group: "builtin",
          },
        ]}
        connectorTools={[
          {
            name: "connector_linear__create_issue",
            label: "Create issue",
            description: "Create a Linear issue",
            group: "connector",
            connectorName: "Linear",
          },
        ]}
        selected={["issue_refund"]}
        onChange={onChange}
      />,
    );

    const checkboxes = view.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(2);
    fireEvent.click(checkboxes[0]!);
    expect(onChange).toHaveBeenCalledWith([]);

    fireEvent.click(checkboxes[1]!);
    expect(onChange).toHaveBeenCalledWith([
      "issue_refund",
      "connector_linear__create_issue",
    ]);
  });
});
