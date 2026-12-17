import { it, expect, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent } from "../../../test/render";
import { getCsatReportFixture } from "../../../api/team/get-csat-report.fixture";
import { CsatBreakdown } from "./csat-breakdown";
it("labels UTC weeks and drills into the selected team", () => {
  const metric = { ratings: 10, average: 4.5, positiveRate: 0.8 };
  const data = getCsatReportFixture.ok({
    weekly: [{ week: "2026-11-02", ...metric }],
    byTeam: [{ id: "team_id", name: "Billing", ...metric }],
    truncated: true,
  });
  const choose = vi.fn();
  const view = renderComponent(
    <CsatBreakdown report={data} onFilter={choose} />,
  );
  expect(
    view.getByRole("row", { name: /Nov 2, 2026 10 4.5 80%/ }),
  ).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Team" }));
  fireEvent.click(view.getByRole("button", { name: "Billing" }));
  expect(choose).toHaveBeenCalledWith({
    name: "Billing",
    query: { teamId: "team_id" },
  });
  expect(view.getByText(/Only the 50/)).toBeVisible();
});
