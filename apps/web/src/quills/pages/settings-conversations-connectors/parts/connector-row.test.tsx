import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import type { ConnectorSummaryItem } from "../connector.type";
import { ConnectorRow } from "./connector-row";

const oauthConnector: ConnectorSummaryItem = {
  id: "conn_1",
  name: "Linear",
  slug: "linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "oauth",
  status: "connected",
  toolCount: 3,
  lastError: null,
  updatedAt: null,
};

describe("ConnectorRow", () => {
  it("renders status badge, triggers policy selection, OAuth, refresh, edit, and delete", async () => {
    const onSelect = vi.fn();
    const onRefresh = vi.fn();
    const onStartOAuth = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const view = renderComponent(
      <ConnectorRow
        connector={oauthConnector}
        selected={true}
        canManage={true}
        refreshing={false}
        startingOAuth={false}
        onSelect={onSelect}
        onRefresh={onRefresh}
        onStartOAuth={onStartOAuth}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(view.getByText("Connected")).toBeInTheDocument();
    expect(view.getByText("3 tools")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Tool policies" }));
    expect(onSelect).toHaveBeenCalledWith("conn_1");

    fireEvent.click(view.getByRole("button", { name: "Connect OAuth" }));
    expect(onStartOAuth).toHaveBeenCalledWith("conn_1");

    fireEvent.click(view.getByRole("button", { name: "Refresh tools" }));
    expect(onRefresh).toHaveBeenCalledWith("conn_1");

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith("conn_1");

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(oauthConnector);
  });

  it("renders error state and hides management buttons when viewer cannot manage", () => {
    const view = renderComponent(
      <ConnectorRow
        connector={{
          ...oauthConnector,
          status: "error",
          lastError: "Connection timed out",
        }}
        selected={false}
        canManage={false}
        refreshing={false}
        startingOAuth={false}
        onSelect={vi.fn()}
        onRefresh={vi.fn()}
        onStartOAuth={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(view.getByText("Error")).toBeInTheDocument();
    expect(view.getByText("Connection timed out")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: "Connect OAuth" })).toBeNull();
    expect(view.queryByRole("button", { name: "Refresh tools" })).toBeNull();
    expect(view.queryByRole("button", { name: "Actions" })).toBeNull();
  });
});
