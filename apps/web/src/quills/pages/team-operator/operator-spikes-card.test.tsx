import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorSpikesCard } from "./operator-spikes-card";

describe("OperatorSpikesCard", () => {
  it("renders empty state and detected spike items", () => {
    const empty = renderComponent(<OperatorSpikesCard spikes={[]} />);
    expect(
      empty.getByText("No abnormal spikes detected in this window."),
    ).toBeInTheDocument();

    const view = renderComponent(
      <OperatorSpikesCard
        spikes={[
          {
            metric: "escalation_rate",
            severity: "critical",
            bucketLabel: "2026-01-05",
            baselineMean: 10,
            baselineStdDev: 3,
            currentValue: 28,
            delta: 18,
            zScore: 3.1,
            ratio: 2.8,
            summary: "Escalations nearly tripled.",
          },
        ]}
      />,
    );
    expect(view.getByText("Critical")).toBeInTheDocument();
    expect(view.getByText("Escalation rate")).toBeInTheDocument();
    expect(view.getByText("Baseline 10.0 (current 28.0)")).toBeInTheDocument();
  });
});
