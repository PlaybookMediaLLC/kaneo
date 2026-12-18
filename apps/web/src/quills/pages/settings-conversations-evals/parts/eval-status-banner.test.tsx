import { describe, expect, it } from "vite-plus/test";
import { runAssistantEvalFixture } from "../../../api/team/run-assistant-eval.fixture";
import { renderComponent } from "../../../test/render";
import { EvalStatusBanner } from "./eval-status-banner";

describe("EvalStatusBanner", () => {
  it("shows the locked status when no evaluation run exists", () => {
    const view = renderComponent(<EvalStatusBanner latest={null} />);
    expect(view.getByRole("status")).toHaveTextContent(
      "No evaluation run yet — Auto mode locked",
    );
  });

  it("shows the unlocked status when the latest run passed", () => {
    const view = renderComponent(
      <EvalStatusBanner
        latest={runAssistantEvalFixture.ok({
          passed: true,
          passedCases: 4,
          totalCases: 4,
          channel: "email",
        })}
      />,
    );
    expect(view.getByRole("status")).toHaveTextContent(
      "Evaluation passed — Auto mode unlocked",
    );
    expect(view.getByText(/4 of 4 guardrail cases passed/)).toBeInTheDocument();
  });

  it("shows an error alert when the latest run failed", () => {
    const view = renderComponent(
      <EvalStatusBanner
        latest={runAssistantEvalFixture.ok({
          passed: false,
          passedCases: 2,
          totalCases: 4,
        })}
      />,
    );
    expect(view.getByRole("alert")).toHaveTextContent(
      "Evaluation failed — Auto mode blocked",
    );
    expect(view.getByText(/2 of 4 cases passed/)).toBeInTheDocument();
  });
});
