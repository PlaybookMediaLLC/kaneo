import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import type { ConnectorFormValues } from "../connector.type";
import { ConnectorFormFields } from "./connector-form-fields";

const baseValues: ConnectorFormValues = {
  name: "Linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "none",
  bearerToken: "",
  clearBearerToken: false,
  enabled: true,
  assignments: { agent: false, copilot: true },
};

describe("ConnectorFormFields", () => {
  it("updates name, url, authMode, and enabled toggle when editing", async () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <ConnectorFormFields
        id="conn"
        isEditing={true}
        hasSecret={false}
        values={baseValues}
        onChange={onChange}
      />,
    );

    fireEvent.change(view.getByLabelText("Connector name"), {
      target: { value: "GitHub" },
    });
    expect(onChange).toHaveBeenCalledWith({ ...baseValues, name: "GitHub" });

    fireEvent.change(view.getByLabelText("Server URL (HTTPS)"), {
      target: { value: "https://mcp.github.com/mcp" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      url: "https://mcp.github.com/mcp",
    });

    await choose("Authentication mode", "Bearer token");
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      authMode: "bearer",
    });

    fireEvent.click(view.getByRole("switch", { name: "Enabled" }));
    expect(onChange).toHaveBeenCalledWith({ ...baseValues, enabled: false });
  });

  it("renders field validation alerts when errors are supplied", () => {
    const view = renderComponent(
      <ConnectorFormFields
        id="conn"
        isEditing={false}
        hasSecret={false}
        errors={{ name: "Required", url: "Must be HTTPS" }}
        values={baseValues}
        onChange={vi.fn()}
      />,
    );

    const alerts = view.getAllByRole("alert");
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent("Required");
    expect(alerts[1]).toHaveTextContent("Must be HTTPS");
    expect(view.queryByRole("switch", { name: "Enabled" })).toBeNull();
  });
});
