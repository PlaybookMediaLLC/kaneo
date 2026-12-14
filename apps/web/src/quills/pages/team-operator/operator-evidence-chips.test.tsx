import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorEvidenceChips } from "./operator-evidence-chips";

describe("OperatorEvidenceChips", () => {
  it("renders translated evidence badges and hides when empty", () => {
    const empty = renderComponent(<OperatorEvidenceChips items={[]} />);
    expect(empty.container).toBeEmptyDOMElement();

    const view = renderComponent(
      <OperatorEvidenceChips
        items={[
          {
            kind: "qa_evaluation",
            id: "eval_1",
            label: "Score 62%",
            detail: "Flagged evaluation",
          },
        ]}
      />,
    );
    expect(view.getByText("Evidence:")).toBeInTheDocument();
    expect(view.getByText("QA")).toBeInTheDocument();
    expect(view.getByText("Score 62%")).toBeInTheDocument();
  });
});
