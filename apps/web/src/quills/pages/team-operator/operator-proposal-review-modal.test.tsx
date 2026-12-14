import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createOperatorProposalFixture } from "../../api/team/create-operator-proposal.fixture";
import { renderComponent } from "../../test/render";
import { OperatorProposalReviewModal } from "./operator-proposal-review-modal";

describe("OperatorProposalReviewModal", () => {
  it("captures review note and confirms approval", () => {
    const onNoteChange = vi.fn();
    const onConfirm = vi.fn();

    const view = renderComponent(
      <OperatorProposalReviewModal
        proposal={createOperatorProposalFixture.ok()}
        reviewMode="apply"
        reviewNote=""
        busy={false}
        onNoteChange={onNoteChange}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(view.getByText("Approve and apply proposal?")).toBeInTheDocument();
    fireEvent.change(view.getByLabelText("Review note"), {
      target: { value: "Looks good" },
    });
    expect(onNoteChange).toHaveBeenCalledWith("Looks good");

    fireEvent.click(view.getByRole("button", { name: "Approve & Apply" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
