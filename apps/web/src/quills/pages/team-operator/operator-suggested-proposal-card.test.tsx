import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorSuggestedProposalCard } from "./operator-suggested-proposal-card";

describe("OperatorSuggestedProposalCard", () => {
  it("renders suggested proposal details and triggers creation", () => {
    const onCreateProposal = vi.fn();
    const view = renderComponent(
      <OperatorSuggestedProposalCard
        suggested={{
          targetType: "kb_article",
          action: "create",
          title: "Refund FAQ",
          rationale: "Addresses repeated billing questions",
          diffAfter: { title: "Refund FAQ", content: "Details" },
          evidenceRefs: [],
        }}
        onCreateProposal={onCreateProposal}
      />,
    );

    expect(view.getByText("Refund FAQ")).toBeInTheDocument();
    expect(
      view.getByText("Addresses repeated billing questions"),
    ).toBeInTheDocument();

    fireEvent.click(
      view.getByRole("button", { name: "Create Reviewable Proposal" }),
    );
    expect(onCreateProposal).toHaveBeenCalledTimes(1);
  });
});
