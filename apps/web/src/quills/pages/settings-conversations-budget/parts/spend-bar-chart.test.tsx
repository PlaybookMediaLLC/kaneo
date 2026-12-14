import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { formatStepLabel, SpendBarChart } from "./spend-bar-chart";

describe("SpendBarChart", () => {
  it("shows empty message when no step usage is recorded", () => {
    const view = renderComponent(<SpendBarChart byStep={[]} />);
    expect(
      view.getByText("Spend & call distribution by feature"),
    ).toBeInTheDocument();
    expect(
      view.getByText("No AI usage recorded this month."),
    ).toBeInTheDocument();
  });

  it("renders proportional SVG spend and call bars per pipeline step with formatted labels", () => {
    const view = renderComponent(
      <SpendBarChart
        byStep={[
          {
            step: "customer_agent",
            calls: 15,
            totalTokens: 45000,
            spendUsd: 0.75,
          },
          {
            step: "qa_grader",
            calls: 5,
            totalTokens: 15000,
            spendUsd: 0.25,
          },
        ]}
      />,
    );

    expect(view.getByText("Customer Agent")).toBeInTheDocument();
    expect(view.getByText("QA Grader")).toBeInTheDocument();
    expect(view.getByText("$1.00 · 20 calls")).toBeInTheDocument();
    expect(
      view.getByRole("img", {
        name: "Customer Agent: $0.7500 (75% of spend), 15 calls",
      }),
    ).toBeInTheDocument();
    expect(
      view.getByRole("img", {
        name: "QA Grader: $0.2500 (25% of spend), 5 calls",
      }),
    ).toBeInTheDocument();
  });

  it("formats known pipeline steps and title-cases unknown fallback steps", () => {
    expect(formatStepLabel("qa_grader")).toBe("QA Grader");
    expect(formatStepLabel("customer_agent")).toBe("Customer Agent");
    expect(formatStepLabel("copilot")).toBe("Copilot");
    expect(formatStepLabel("copilot_transform")).toBe("Copilot Transform");
    expect(formatStepLabel("conversation_summary")).toBe(
      "Conversation Summary",
    );
    expect(formatStepLabel("operator")).toBe("Operator");
    expect(formatStepLabel("copilot_draft")).toBe("Copilot Draft");
  });
});
