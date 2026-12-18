import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { ConnectorFormValues } from "../connector.type";
import { BearerTokenField } from "./bearer-token-field";

const baseValues: ConnectorFormValues = {
  name: "Linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "bearer",
  bearerToken: "",
  clearBearerToken: false,
  enabled: true,
  assignments: { agent: false, copilot: true },
};

describe("BearerTokenField", () => {
  it("renders nothing when authMode is not bearer", () => {
    const view = renderComponent(
      <BearerTokenField
        id="conn"
        isEditing={false}
        hasSecret={false}
        values={{ ...baseValues, authMode: "none" }}
        onChange={vi.fn()}
      />,
    );

    expect(view.queryByLabelText("Bearer token")).toBeNull();
  });

  it("updates bearer token, shows stored secret options, and renders validation error", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <BearerTokenField
        id="conn"
        isEditing={true}
        hasSecret={true}
        error="This field is required."
        values={baseValues}
        onChange={onChange}
      />,
    );

    expect(view.getByRole("alert")).toHaveTextContent(
      "This field is required.",
    );
    fireEvent.change(view.getByLabelText("Bearer token"), {
      target: { value: "tok_123" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      bearerToken: "tok_123",
    });

    fireEvent.click(view.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      clearBearerToken: true,
    });
  });
});
