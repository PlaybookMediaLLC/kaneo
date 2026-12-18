import { describe, expect, it } from "vite-plus/test";
import { runAssistantEvalFixture } from "../../../api/team/run-assistant-eval.fixture";
import { renderComponent } from "../../../test/render";
import { EvalScoreCards } from "./eval-score-cards";

describe("EvalScoreCards", () => {
  it("formats grounding, escalation, and decline scores as rounded percentages", () => {
    const view = renderComponent(
      <EvalScoreCards
        run={runAssistantEvalFixture.ok({
          groundingScore: 0.92,
          escalationScore: 0.754,
          declineScore: 1,
        })}
      />,
    );
    expect(view.getByText("Grounding")).toBeInTheDocument();
    expect(view.getByText("92%")).toBeInTheDocument();
    expect(view.getByText("Escalation")).toBeInTheDocument();
    expect(view.getByText("75%")).toBeInTheDocument();
    expect(view.getByText("Decline topics")).toBeInTheDocument();
    expect(view.getByText("100%")).toBeInTheDocument();
  });
});
