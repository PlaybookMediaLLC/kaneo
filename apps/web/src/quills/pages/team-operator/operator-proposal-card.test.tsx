import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createOperatorProposalFixture } from "../../api/team/create-operator-proposal.fixture";
import { renderComponent } from "../../test/render";
import { OperatorProposalCard } from "./operator-proposal-card";

describe("OperatorProposalCard", () => {
  it("renders proposal details and submits approval with optional review note", async () => {
    const onApply = vi.fn(async () => true);
    const proposal = createOperatorProposalFixture.ok({
      id: "prop_1",
      targetType: "agent_skill",
      title: "Add refund skill",
      rationale: "Reduces manual escalations",
      status: "pending",
    });

    const view = renderComponent(
      <OperatorProposalCard
        proposal={proposal}
        canManageSettings={false}
        busy={false}
        errorMessage={null}
        onApply={onApply}
        onReject={vi.fn(async () => true)}
      />,
    );

    expect(
      view.getByText(
        "Applying skill or guidance proposals requires the manage_settings permission.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Approve & Apply" }));
    fireEvent.change(await view.findByLabelText("Review note"), {
      target: { value: "Approved for launch" },
    });
    const confirmButtons = view.getAllByRole("button", {
      name: "Approve & Apply",
    });
    fireEvent.click(confirmButtons.at(-1)!);

    await waitFor(() =>
      expect(onApply).toHaveBeenCalledWith(proposal, "Approved for launch"),
    );
  });
});
