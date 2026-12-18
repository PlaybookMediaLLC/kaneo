import { it, expect } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { getCsatReportFixture } from "../../../api/team/get-csat-report.fixture";
import { CsatSummary } from "./csat-summary";
it("distinguishes an empty email cohort from zero negative ratings", () => {
  const data = getCsatReportFixture.ok({
    summary: {
      ratings: 5,
      average: 4.4,
      positiveRate: 0.8,
      negativeRate: 0,
      requested: 0,
      responseRate: null,
    },
    distribution: [{ rating: 5, count: 4 }],
  });
  const view = renderComponent(<CsatSummary report={data} />);
  expect(view.getByText("80%")).toBeVisible();
  expect(view.getByText("0%")).toBeVisible();
  expect(view.getByText("—")).toBeVisible();
  expect(view.getByLabelText("5 out of 5")).toHaveAttribute(
    "aria-valuenow",
    "4",
  );
});
