import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleOutcomes } from "./rule-outcomes";

it("fetches only the latest run and distinguishes a missing count from a missing run", async () => {
  const api = mockApi();
  api.reply({ runs: [{ startedAt: "2026-01-01T08:00:00Z" }] });
  const view = renderPage(() => <RuleOutcomes workflowId="a" />, meta);
  expect(await view.findByText(/Last run /)).toBeVisible();
  expect(view.getByText("0 runs")).toBeVisible();
  expect(
    new URL(api.calls("listQuillsWorkflowRuns")[0].url).searchParams.get(
      "limit",
    ),
  ).toBe("1");
});
