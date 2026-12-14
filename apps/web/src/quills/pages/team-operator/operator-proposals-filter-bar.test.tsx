import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorProposalsFilterBar } from "./operator-proposals-filter-bar";

describe("OperatorProposalsFilterBar", () => {
  it("renders status/target filters and triggers new proposal button", () => {
    const onNewProposal = vi.fn();
    const view = renderComponent(
      <OperatorProposalsFilterBar
        status="pending"
        targetType="all"
        onStatusChange={vi.fn()}
        onTargetChange={vi.fn()}
        onNewProposal={onNewProposal}
      />,
    );

    expect(view.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    expect(view.getByRole("combobox", { name: "Target" })).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "New Proposal" }));
    expect(onNewProposal).toHaveBeenCalledTimes(1);
  });
});
