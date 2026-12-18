import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaEvaluationsTab } from "./qa-evaluations-tab";

describe("QaEvaluationsTab", () => {
  it("renders empty status when there are no evaluations", () => {
    const view = renderComponent(
      <QaEvaluationsTab
        workspaceId="ws_1"
        evaluations={[]}
        scorecardNameById={new Map()}
        loading={false}
        problem={null}
        flaggedOnly={false}
        reviewStatus="all"
        channel="all"
        canUpdate
        canManageSettings
        busyEvaluationId={null}
        onFlaggedOnlyChange={vi.fn()}
        onReviewStatusChange={vi.fn()}
        onChannelChange={vi.fn()}
        onRetry={vi.fn()}
        onOpenGradeDialog={vi.fn()}
        onMarkReviewed={vi.fn()}
        onDismiss={vi.fn()}
        onAddToEval={vi.fn()}
      />,
    );

    expect(view.getByRole("status")).toHaveTextContent(
      "No QA evaluations match",
    );
  });
});
