import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaEvaluationFooter } from "./qa-evaluation-footer";
import type { QaEvaluationItem } from "./qa-types";

const evaluation: QaEvaluationItem = {
  id: "eval_1",
  scorecardId: "sc_1",
  conversationId: "conv_42",
  channel: "email",
  evaluatorType: "ai",
  evaluatorPrincipalId: null,
  overallScore: 62,
  passed: false,
  flagged: true,
  reviewStatus: "open",
  criteriaScores: [],
  summary: null,
  evalCaseId: "case_7",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("QaEvaluationFooter", () => {
  it("renders eval case badge and triggers action callbacks", () => {
    const onMarkReviewed = vi.fn();
    const onDismiss = vi.fn();
    const onAddToEval = vi.fn();

    const view = renderComponent(
      <QaEvaluationFooter
        workspaceId="ws_1"
        evaluation={evaluation}
        canUpdate
        canManageSettings
        busy={false}
        onMarkReviewed={onMarkReviewed}
        onDismiss={onDismiss}
        onAddToEval={onAddToEval}
      />,
    );

    expect(view.getByText("Eval case case_7")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Mark reviewed" }));
    fireEvent.click(view.getByRole("button", { name: "Dismiss" }));
    fireEvent.click(view.getByRole("button", { name: "Add to eval suite" }));

    expect(onMarkReviewed).toHaveBeenCalledWith("eval_1");
    expect(onDismiss).toHaveBeenCalledWith("eval_1");
    expect(onAddToEval).toHaveBeenCalledWith("eval_1");
  });
});
