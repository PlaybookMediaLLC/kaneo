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

  it("shows 0% of closest cap when caps are configured and usage is 0, and No cap configured only when all caps are null", () => {
    const base = getAssistantBudgetFixture.ok({
      config: {
        dailyCapUsd: 25,
        monthlyCapUsd: null,
        monthlyTokenCap: null,
        alertThresholdPercent: 80,
        degradeBehavior: "draft_mode",
        cheaperModel: null,
      },
      usage: {
        dailySpendUsd: 0,
        monthlySpendUsd: 0,
        monthlyTokens: 0,
        projectedMonthlySpendUsd: 0,
        usagePercent: 0,
        alertTriggered: false,
        degradedMode: "normal",
        reason: null,
        byStep: [],
        topConversations: [],
      },
    });

    const configuredView = renderComponent(
      <BudgetSummaryCards usage={base.usage} config={base.config} />,
    );
    expect(configuredView.getByText("0% of closest cap")).toBeInTheDocument();
    expect(configuredView.queryByText("No cap configured")).toBeNull();

    const uncappedView = renderComponent(
      <BudgetSummaryCards
        usage={base.usage}
        config={{
          ...base.config,
          dailyCapUsd: null,
          monthlyCapUsd: null,
          monthlyTokenCap: null,
        }}
      />,
    );
    expect(uncappedView.getByText("No cap configured")).toBeInTheDocument();
  });
});
