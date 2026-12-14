import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaGradeTargetFields } from "./qa-grade-target-fields";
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
  criteria: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("QaGradeTargetFields", () => {
  it("propagates conversation ID input and displays validation errors", () => {
    const onConversationIdChange = vi.fn();
    const view = renderComponent(
      <QaGradeTargetFields
        id="grade"
        scorecards={[scorecard]}
        selectedId="sc_1"
        conversationId=""
        conversationError="Required"
        onSelectScorecard={vi.fn()}
        onConversationIdChange={onConversationIdChange}
      />,
    );

    expect(view.getByRole("alert")).toHaveTextContent("Required");
    fireEvent.change(view.getByLabelText("Conversation ID"), {
      target: { value: "conv_9" },
    });
    expect(onConversationIdChange).toHaveBeenCalledWith("conv_9");
  });
});
