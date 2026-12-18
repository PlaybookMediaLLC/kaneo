import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { buildInitialProposalForm } from "./operator-proposal-helpers";
import { OperatorProposalMetaFields } from "./operator-proposal-meta-fields";

describe("OperatorProposalMetaFields", () => {
  it("updates title, rationale, and renders target ID field for updates", () => {
    const onPatch = vi.fn();
    const form = {
      ...buildInitialProposalForm(null),
      action: "update" as const,
    };

    const view = renderComponent(
      <OperatorProposalMetaFields id="meta" form={form} onPatch={onPatch} />,
    );

    fireEvent.change(view.getByLabelText("Target record ID"), {
      target: { value: "article_1" },
    });
    expect(onPatch).toHaveBeenCalledWith({ targetId: "article_1" });

    fireEvent.change(view.getByLabelText("Proposal title"), {
      target: { value: "Clarify refund steps" },
    });
    expect(onPatch).toHaveBeenCalledWith({ title: "Clarify refund steps" });
  });
});
