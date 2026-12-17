import { it, expect } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { getHelpCenterSearchInsightsFixture } from "../../../api/team/get-help-center-search-insights.fixture";
import { HcMetrics } from "./hc-metrics";
it("shows search totals and the rounded click rate", () => {
  const view = renderComponent(
    <HcMetrics
      data={getHelpCenterSearchInsightsFixture.ok({
        totalSearches: 23,
        clickThroughRate: 0.253,
      })}
    />,
  );
  expect(view.getByText("23")).toBeInTheDocument();
  expect(view.getByText("25%")).toBeInTheDocument();
});
