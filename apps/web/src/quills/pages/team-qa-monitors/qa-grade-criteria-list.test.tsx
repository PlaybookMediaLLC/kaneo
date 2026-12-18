import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaGradeCriteriaList } from "./qa-grade-criteria-list";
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
      description: "Verify refund window",
      weight: 50,
      passThreshold: 80,
      critical: true,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("QaGradeCriteriaList", () => {
  it("renders criterion controls and propagates score and rationale edits", () => {
    const onScoreChange = vi.fn();
    const onRationaleChange = vi.fn();
    const view = renderComponent(
      <QaGradeCriteriaList
        scorecard={scorecard}
        drafts={{ accuracy: { score: 90, rationale: "" } }}
        onScoreChange={onScoreChange}
        onRationaleChange={onRationaleChange}
      />,
    );

    expect(view.getByText("Critical")).toBeInTheDocument();
    fireEvent.change(view.getByLabelText("Policy accuracy"), {
      target: { value: "70" },
    });
    expect(onScoreChange).toHaveBeenCalledWith("accuracy", 70);

    fireEvent.change(
      view.getByPlaceholderText("Optional rationale or evidence note"),
      { target: { value: "Missed detail" } },
    );
    expect(onRationaleChange).toHaveBeenCalledWith("accuracy", "Missed detail");
  });
});
