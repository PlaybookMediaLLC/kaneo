import { it, expect } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { getFeedbackInsightsFixture } from "../../../api/team/get-feedback-insights.fixture";
import { FeedbackInsights } from "./feedback-insights";
it("shows feedback independently when the support module is disabled", () => {
  const view = renderComponent(
    <FeedbackInsights
      workspaceId="ws"
      data={getFeedbackInsightsFixture.ok()}
    />,
  );
  expect(view.getByText("No feedback in this range")).toBeVisible();
});
