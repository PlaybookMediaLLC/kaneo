import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { ConnectorFormValues } from "../connector.type";
import { ConnectorAssignmentsBlock } from "./connector-assignments-block";

const baseValues: ConnectorFormValues = {
  name: "Linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "none",
  bearerToken: "",
  clearBearerToken: false,
  enabled: true,
  assignments: { agent: false, copilot: true },
};

describe("ConnectorAssignmentsBlock", () => {
  it("toggles customer agent and copilot assignments", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <ConnectorAssignmentsBlock
        id="conn"
        values={baseValues}
        onChange={onChange}
      />,
    );

    const switches = view.getAllByRole("switch");
    expect(switches).toHaveLength(2);

    fireEvent.click(switches[0]!);
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      assignments: { agent: true, copilot: true },
    });

    fireEvent.click(switches[1]!);
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      assignments: { agent: false, copilot: false },
    });
  });
});
