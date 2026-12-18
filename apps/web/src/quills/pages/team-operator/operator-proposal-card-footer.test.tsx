import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createOperatorProposalFixture } from "../../api/team/create-operator-proposal.fixture";
import { renderComponent } from "../../test/render";
import { OperatorProposalCardFooter } from "./operator-proposal-card-footer";

const baseProposal = createOperatorProposalFixture.ok({
  id: "prop_1",
  targetType: "kb_article",
  action: "create",
  title: "Refund FAQ",
  rationale: "Reduces repeated billing escalations",
  status: "pending",
});

describe("OperatorProposalCardFooter", () => {
  it("triggers reject and apply callbacks for pending proposals", () => {
    const onOpenReject = vi.fn();
    const onOpenApply = vi.fn();
    const view = renderComponent(
      <OperatorProposalCardFooter
        proposal={baseProposal}
        isPending
        busy={false}
        onOpenReject={onOpenReject}
        onOpenApply={onOpenApply}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Reject" }));
    fireEvent.click(view.getByRole("button", { name: "Approve & Apply" }));

    expect(onOpenReject).toHaveBeenCalledTimes(1);
    expect(onOpenApply).toHaveBeenCalledTimes(1);
  });

  it("renders review note when proposal has already been reviewed", () => {
    const view = renderComponent(
      <OperatorProposalCardFooter
        proposal={{
          ...baseProposal,
          status: "applied",
          reviewNote: "Looks good",
        }}
        isPending={false}
        busy={false}
        onOpenReject={vi.fn()}
        onOpenApply={vi.fn()}
      />,
    );

    expect(view.getByText(/Looks good/)).toBeInTheDocument();
  });
});
