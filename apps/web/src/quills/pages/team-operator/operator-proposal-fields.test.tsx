import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorProposalFields } from "./operator-proposal-fields";
import { buildInitialProposalForm } from "./operator-proposal-helpers";

describe("OperatorProposalFields", () => {
  it("renders disable note and KB/skill field variants", () => {
    const base = buildInitialProposalForm(null);
    const disableView = renderComponent(
      <OperatorProposalFields
        id="p1"
        form={{ ...base, action: "disable" }}
        onPatch={vi.fn()}
      />,
    );
    expect(
      disableView.getByText(/set the target record to disabled\/unpublished/i),
    ).toBeInTheDocument();

    const onPatch = vi.fn();
    const skillView = renderComponent(
      <OperatorProposalFields
        id="p2"
        form={{ ...base, targetType: "agent_skill" }}
        onPatch={onPatch}
      />,
    );
    fireEvent.change(skillView.getByLabelText("Skill name"), {
      target: { value: "Refunds" },
    });
    expect(onPatch).toHaveBeenCalledWith({ skillName: "Refunds" });
  });
});
