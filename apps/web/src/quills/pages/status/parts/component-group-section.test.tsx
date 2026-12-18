import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ComponentGroupSection } from "./component-group-section";

describe("ComponentGroupSection", () => {
  it("preserves component groups, toggles collapse, and renders uptime bars", () => {
    const view = renderComponent(
      <ComponentGroupSection
        groups={[
          {
            id: "grp_1",
            name: "Core Platform",
            collapsed: false,
            components: [
              {
                id: "comp_1",
                name: "REST API",
                description: "Public endpoints",
                status: "operational",
                showUptime: true,
              },
            ],
          },
        ]}
        ungroupedComponents={[
          {
            id: "comp_2",
            name: "Status Notifications",
            description: null,
            status: "degraded_performance",
            showUptime: false,
          },
        ]}
        uptimeSeries={[
          {
            componentId: "comp_1",
            days: [
              {
                date: "2026-12-14",
                worstStatus: "operational",
                uptimePct: 99.95,
              },
            ],
          },
        ]}
      />,
    );

    expect(view.getByText("Core Platform")).toBeInTheDocument();
    expect(view.getByText("REST API")).toBeInTheDocument();
    expect(view.getByText("99.95% uptime")).toBeInTheDocument();
    expect(view.getByText("Other components")).toBeInTheDocument();
    expect(view.getByText("Status Notifications")).toBeInTheDocument();

    const toggle = view.getByRole("button", { name: /Core Platform/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(view.queryByText("REST API")).not.toBeInTheDocument();
  });
});
