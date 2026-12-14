import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { UptimeBar } from "./uptime-bar";

describe("UptimeBar", () => {
  it("renders 90 daily segments with accessible tooltips and summary footer", () => {
    const view = renderComponent(
      <UptimeBar
        componentName="Core API"
        days={[
          { date: "2026-12-12", worstStatus: "operational", uptimePct: 100 },
          {
            date: "2026-12-13",
            worstStatus: "degraded_performance",
            uptimePct: 99.5,
          },
          { date: "2026-12-14", worstStatus: "major_outage", uptimePct: 95 },
        ]}
      />,
    );

    const chart = view.getByRole("img", { name: "Core API 90-day uptime" });
    expect(chart.children).toHaveLength(90);
    expect(view.getByLabelText("2026-12-13: 99.50% uptime")).toHaveAttribute(
      "title",
      "2026-12-13: 99.50% uptime",
    );
    expect(view.getByText("90 days ago")).toBeInTheDocument();
    expect(view.getByText("98.17% uptime")).toBeInTheDocument();
    expect(view.getByText("Today")).toBeInTheDocument();
  });

  it("renders no-data placeholder when days list is empty", () => {
    const view = renderComponent(
      <UptimeBar componentName="Webhooks" days={[]} />,
    );
    expect(view.getByText("No uptime data")).toBeInTheDocument();
  });
});
