import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { runAssistantEvalFixture } from "../../../api/team/run-assistant-eval.fixture";
import { renderComponent } from "../../../test/render";
import { EvalHistoryList } from "./eval-history-list";

describe("EvalHistoryList", () => {
  it("renders an empty state when there are no runs", () => {
    const view = renderComponent(
      <EvalHistoryList runs={[]} selectedId={null} onSelect={vi.fn()} />,
    );
    expect(view.getByText("No evaluation runs recorded")).toBeInTheDocument();
  });

  it("marks the selected run and calls onSelect when another run is clicked", () => {
    const onSelect = vi.fn();
    const runs = [
      runAssistantEvalFixture.ok({
        id: "r1",
        channel: "messenger",
        passed: true,
        passedCases: 3,
        totalCases: 3,
        promptDigest: "1111222233334444",
      }),
      runAssistantEvalFixture.ok({
        id: "r2",
        channel: "widget",
        passed: false,
        passedCases: 1,
        totalCases: 3,
        promptDigest: "aaaabbbbccccdddd",
      }),
    ];
    const view = renderComponent(
      <EvalHistoryList runs={runs} selectedId="r1" onSelect={onSelect} />,
    );
    const first = view.getByRole("button", { name: /3\/3 passed/ });
    const second = view.getByRole("button", { name: /1\/3 passed/ });
    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(second).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith("r2");
  });
});
