import { useForm } from "react-hook-form";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaGradeFormFields } from "./qa-grade-form-fields";
import {
  buildInitialGradeScores,
  type GradeDialogFormValues,
} from "./qa-scorecard-helpers";
import type { QaScorecardItem } from "./qa-types";

const scorecard: QaScorecardItem = {
  id: "sc_1",
  name: "Billing Quality",
  description: null,
  channels: ["email"],
  passThreshold: 80,
  autoGrade: true,
  enabled: true,
  createdByPrincipalId: null,
  criteria: [
    {
      id: "accuracy",
      name: "Accuracy",
      description: "",
      weight: 50,
      passThreshold: 80,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function Harness() {
  const form = useForm<GradeDialogFormValues>({
    defaultValues: {
      scorecardId: scorecard.id,
      conversationId: "conv_1",
      summary: "",
      drafts: buildInitialGradeScores(scorecard),
    },
  });
  return (
    <QaGradeFormFields
      id="grade"
      scorecards={[scorecard]}
      first={scorecard}
      form={form}
    />
  );
}

describe("QaGradeFormFields", () => {
  it("renders scorecard target fields, criteria list, and summary textarea", () => {
    const view = renderComponent(<Harness />);

    expect(view.getByDisplayValue("conv_1")).toBeInTheDocument();
    expect(view.getByText("Accuracy")).toBeInTheDocument();
    expect(view.getByLabelText("Summary notes (optional)")).toBeInTheDocument();
  });
});
