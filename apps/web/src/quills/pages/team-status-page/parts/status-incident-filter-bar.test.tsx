import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusIncidentFilterBar } from "./status-incident-filter-bar";

describe("StatusIncidentFilterBar", () => {
  it("renders filter buttons and invokes create when allowed", () => {
    const onCreate = vi.fn();
    const view = renderComponent(
      <StatusIncidentFilterBar
        stateFilter="all"
        canCreate
        onFilterChange={vi.fn()}
        onCreate={onCreate}
      />,
    );
    fireEvent.click(
      view.getByRole("button", { name: /New incident \/ maintenance/i }),
    );
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("hides create button when creation is not permitted", () => {
    const view = renderComponent(
      <StatusIncidentFilterBar
        stateFilter="active"
        canCreate={false}
        onFilterChange={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(
      view.queryByRole("button", { name: /New incident \/ maintenance/i }),
    ).not.toBeInTheDocument();
  });
});
