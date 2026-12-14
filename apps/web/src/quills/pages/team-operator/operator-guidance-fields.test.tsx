import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorGuidanceFields } from "./operator-guidance-fields";
import { buildInitialProposalForm } from "./operator-proposal-helpers";

describe("OperatorGuidanceFields", () => {
  it("updates guidance fields and enabled toggle", () => {
    const onPatch = vi.fn();
    const form = {
      ...buildInitialProposalForm(null),
      targetType: "assistant_guidance" as const,
    };

    const view = renderComponent(
      <OperatorGuidanceFields id="prop" form={form} onPatch={onPatch} />,
    );

    fireEvent.change(view.getByLabelText("Guidance name"), {
      target: { value: "Refund tone" },
    });
    expect(onPatch).toHaveBeenCalledWith({ guidanceName: "Refund tone" });

    fireEvent.click(view.getByRole("switch", { name: "Enabled on apply" }));
    expect(onPatch).toHaveBeenCalledWith({ guidanceEnabled: false });
  });
});
