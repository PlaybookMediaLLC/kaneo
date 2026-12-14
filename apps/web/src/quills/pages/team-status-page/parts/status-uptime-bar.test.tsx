import { describe, expect, it } from "vite-plus/test";
import { getStatusSummaryFixture } from "../../../api/team/get-status-summary.fixture";
import { getStatusUptimeFixture } from "../../../api/team/get-status-uptime.fixture";
import { renderComponent } from "../../../test/render";
import { StatusUptimeBar } from "./status-uptime-bar";

describe("StatusUptimeBar", () => {
  it("renders live summary status and uptime bar", () => {
    const view = renderComponent(
      <StatusUptimeBar
        summary={getStatusSummaryFixture.ok({ uptime90d: 99.95 })}
        uptime={getStatusUptimeFixture.ok({
          series: [
            {
              componentId: "status_component_11jd3kfbf5kznwj47tan9zt24m",
              days: [
                {
                  date: "2026-11-18",
                  worstStatus: "operational",
                  uptimePct: 100,
                },
              ],
            },
          ],
        })}
      />,
    );
    expect(
      view.getByRole("img", { name: /90-day uptime history/i }),
    ).toBeInTheDocument();
  });
});
