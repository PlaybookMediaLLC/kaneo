import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusComponentList } from "./status-component-list";

describe("StatusComponentList", () => {
  it("renders component names, statuses, and 90-day uptime bars", () => {
    const view = renderComponent(
      <StatusComponentList
        components={[
          {
            id: "comp_1",
            name: "REST API",
            description: "Public endpoints",
            status: "operational",
            showUptime: true,
          },
        ]}
        seriesById={
          new Map([
            [
              "comp_1",
              {
                componentId: "comp_1",
                days: [
                  {
                    date: "2026-12-14",
                    worstStatus: "operational",
                    uptimePct: 99.98,
                  },
                ],
              },
            ],
          ])
        }
      />,
    );
    expect(view.getByText("REST API")).toBeInTheDocument();
    expect(view.getByText("Operational")).toBeInTheDocument();
    expect(view.getByText("99.98% uptime")).toBeInTheDocument();
  });
});
