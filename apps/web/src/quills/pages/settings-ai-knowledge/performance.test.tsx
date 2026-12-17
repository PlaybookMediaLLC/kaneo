import { it, expect } from "vite-plus/test";
import { getQuinnPerformanceFixture } from "../../api/team/get-quinn-performance.fixture";
import { getCopilotUsageMetricsFixture } from "../../api/team/get-copilot-usage-metrics.fixture";
import { mockApi } from "../../test/mock-api";
import { renderComponent, teamElement } from "../../test/render";
import { Performance } from "./performance";

it("queries the same 30 UTC days for all metrics and shows missing data explicitly", async () => {
  const api = mockApi();
  api.reply(getQuinnPerformanceFixture.ok({ involvements: 0 }));
  api.reply({ items: [] });
  api.reply(getCopilotUsageMetricsFixture.ok());
  const view = renderComponent(teamElement(<Performance />));
  expect(await view.findByText("No tool calls in this period.")).toBeVisible();
  expect(view.getByText("—")).toBeVisible();
  const dates = api.calls().map((request) => new URL(request.url).searchParams);
  expect(dates).toHaveLength(3);
  const from = dates[0]!.get("from")!,
    to = dates[0]!.get("to")!;
  expect(Date.parse(to) - Date.parse(from)).toBe(29 * 86400000);
  for (const query of dates) {
    expect(query.get("from")).toBe(from);
    expect(query.get("to")).toBe(to);
  }
});
