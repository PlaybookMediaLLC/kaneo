import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getConnectorFixture } from "../../../api/team/get-connector.fixture";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { ConnectorDialog } from "./connector-dialog";

describe("ConnectorDialog", () => {
  it("validates HTTPS URL and bearer token before submitting via PortalForm", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const onOpenChange = vi.fn();
    const view = renderComponent(
      <ConnectorDialog
        open={true}
        connector={null}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    );

    expect(view.getByText("Add MCP connector")).toBeInTheDocument();

    fireEvent.change(view.getByLabelText("Connector name"), {
      target: { value: "Linear" },
    });
    fireEvent.change(view.getByLabelText("Server URL (HTTPS)"), {
      target: { value: "http://insecure.example.com" },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(view.getAllByRole("alert").length).toBeGreaterThan(0),
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(view.getByLabelText("Server URL (HTTPS)"), {
      target: { value: "  https://mcp.linear.app/mcp  " },
    });
    await choose("Authentication mode", "Bearer token");
    fireEvent.change(view.getByLabelText("Bearer token"), {
      target: { value: "  tok_secret  " },
    });
    fireEvent.click(view.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
      authMode: "bearer",
      bearerToken: "tok_secret",
      clearBearerToken: false,
      enabled: true,
      assignments: { agent: false, copilot: true },
    });
  });

  it("populates existing connector values and cancels cleanly", () => {
    const onOpenChange = vi.fn();
    const connector = getConnectorFixture.ok({
      id: "conn_1",
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
      authMode: "oauth",
      enabled: true,
      hasSecret: true,
      assignments: { agent: true, copilot: true },
    });

    const view = renderComponent(
      <ConnectorDialog
        open={true}
        connector={connector}
        onOpenChange={onOpenChange}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );

    expect(view.getByText("Edit MCP connector")).toBeInTheDocument();
    expect(view.getByLabelText("Connector name")).toHaveValue("Linear");

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
