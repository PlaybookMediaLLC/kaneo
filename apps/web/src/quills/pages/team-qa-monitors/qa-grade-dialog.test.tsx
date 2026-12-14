import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaGradeDialog } from "./qa-grade-dialog";
import type { QaScorecardItem } from "./qa-types";

const scorecard: QaScorecardItem = {
  id: "sc_1",
  name: "Billing Quality",
  description: null,
  channels: [],
  passThreshold: 80,
  autoGrade: true,
  enabled: true,
  createdByPrincipalId: null,
  criteria: [
    {
      id: "accuracy",
      name: "Policy accuracy",
      description: "",
      weight: 100,
      passThreshold: 80,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("QaGradeDialog", () => {
  it("shows empty notice when no scorecards exist", () => {
    const view = renderComponent(
      <QaGradeDialog
        open
        scorecards={[]}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn(async () => undefined)}
      />,
    );
    expect(
      view.getByText("Create a scorecard first before grading conversations."),
    ).toBeInTheDocument();
  });

  it("submits graded scores for a conversation", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const view = renderComponent(
      <QaGradeDialog
        open
        scorecards={[scorecard]}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(view.getByLabelText("Conversation ID"), {
      target: { value: "conv_123" },
    });
    fireEvent.change(view.getByLabelText("Summary notes (optional)"), {
      target: { value: "Solid answer" },
    });
    fireEvent.click(view.getByRole("button", { name: "Submit grade" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        scorecardId: "sc_1",
        conversationId: "conv_123",
        summary: "Solid answer",
        scores: [
          {
            criterionId: "accuracy",
            score: 100,
            passed: true,
            rationale: "",
          },
        ],
      }),
    );
  });
});
