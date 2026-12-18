import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getOperatorOverviewFixture } from "../../api/team/get-operator-overview.fixture";
import { renderComponent } from "../../test/render";
import { OperatorOverviewStrip } from "./operator-overview-strip";

describe("OperatorOverviewStrip", () => {
  it("renders summary metrics and switches analytics window", () => {
    const onWindowChange = vi.fn();
    const overview = getOperatorOverviewFixture.ok({
      summary: {
        conversations: 42,
        aiInvolvements: 30,
        escalations: 6,
        escalationRate: 0.2,
        averageQaScore: 88.5,
        flaggedQaCount: 2,
        failedQaCount: 1,
        pendingFeedbackSignals: 3,
        pendingKnowledgeSuggestions: 4,
        pendingProposals: 5,
      },
    });

    const view = renderComponent(
      <OperatorOverviewStrip
        windowDays={14}
        onWindowChange={onWindowChange}
        overview={overview}
        onDraftFromPriority={vi.fn()}
      />,
    );

    expect(view.getByText("42")).toBeInTheDocument();
    expect(view.getByText("20.0%")).toBeInTheDocument();
    expect(view.getByText("88.5%")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "7d" }));
    expect(onWindowChange).toHaveBeenCalledWith(7);
  });
});
