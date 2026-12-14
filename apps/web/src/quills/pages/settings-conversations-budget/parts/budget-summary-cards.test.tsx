import { describe, expect, it } from "vite-plus/test";
import { getAssistantBudgetFixture } from "../../../api/team/get-assistant-budget.fixture";
import { renderComponent } from "../../../test/render";
import { BudgetSummaryCards } from "./budget-summary-cards";

describe("BudgetSummaryCards", () => {
  it("renders spend metrics and progress bar without alert when healthy", () => {
    const { usage } = getAssistantBudgetFixture.ok({
      usage: {
        dailySpendUsd: 0.1234,
        monthlySpendUsd: 15.5,
        monthlyTokens: 45000,
        projectedMonthlySpendUsd: 30,
        usagePercent: 42.5,
        alertTriggered: false,
        degradedMode: "normal",
        reason: null,
        byStep: [],
        topConversations: [],
      },
    });
    const view = renderComponent(<BudgetSummaryCards usage={usage} />);
    expect(view.getByText("$0.1234")).toBeInTheDocument();
    expect(view.getByText("$15.50")).toBeInTheDocument();
    expect(view.getByText("42.5% of closest cap")).toBeInTheDocument();
    expect(view.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "43",
    );
    expect(view.queryByRole("alert")).toBeNull();
  });

  it("shows a degraded alert with localized mode and reason when capped", () => {
    const { usage } = getAssistantBudgetFixture.ok({
      usage: {
        dailySpendUsd: 50,
        monthlySpendUsd: 50,
        monthlyTokens: 100000,
        projectedMonthlySpendUsd: 200,
        usagePercent: 100,
        alertTriggered: true,
        degradedMode: "draft_mode",
        reason: "daily_usd_cap_reached",
        byStep: [],
        topConversations: [],
      },
    });
    const view = renderComponent(<BudgetSummaryCards usage={usage} />);
    expect(view.getByRole("alert")).toHaveTextContent(
      "Budget cap reached — running in Switch to draft mode mode",
    );
    expect(view.getByText("Daily USD spend cap reached.")).toBeInTheDocument();
  });
});
