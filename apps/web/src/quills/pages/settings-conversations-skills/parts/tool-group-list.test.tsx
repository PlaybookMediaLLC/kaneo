import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { SelectableToolOption } from "../skill.type";
import { ToolGroupList } from "./tool-group-list";

const tools: SelectableToolOption[] = [
  {
    name: "connector_linear__create_issue",
    label: "Create issue",
    description: "Create a Linear issue",
    group: "connector",
    connectorName: "Linear",
  },
];

describe("ToolGroupList", () => {
  it("renders tool options with connector badge and toggles selection", () => {
    const onToggle = vi.fn();
    const view = renderComponent(
      <ToolGroupList
        heading="Connected MCP tools"
        items={tools}
        selected={new Set()}
        onToggle={onToggle}
      />,
    );

    expect(view.getByText("Connected MCP tools")).toBeInTheDocument();
    expect(view.getByText("Linear")).toBeInTheDocument();

    fireEvent.click(view.getByRole("checkbox"));
    expect(onToggle).toHaveBeenCalledWith(
      "connector_linear__create_issue",
      true,
    );
  });

  it("renders nothing when items list is empty", () => {
    const view = renderComponent(
      <ToolGroupList
        heading="Empty group"
        items={[]}
        selected={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(view.queryByText("Empty group")).toBeNull();
  });
});
