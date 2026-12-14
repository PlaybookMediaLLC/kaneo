import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { OperatorPrioritiesCard } from "./operator-priorities-card";

describe("OperatorPrioritiesCard", () => {
  it("renders priority items with signal count and drafts a proposal", () => {
    const onDraft = vi.fn();
    const view = renderComponent(
      <OperatorPrioritiesCard
        priorities={[
          {
            id: "pr_1",
            category: "knowledge_gap",
            severity: "warning",
            score: 85,
            title: "Missing refund guide",
            summary: "Customers repeatedly ask about refund timing.",
            evidenceCount: 5,
            suggestedTarget: "kb_article",
            suggestedAction: "create",
          },
        ]}
        onDraftFromPriority={onDraft}
      />,
    );

    expect(view.getByText("Knowledge gap")).toBeInTheDocument();
    expect(view.getByText("5 signals")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Draft proposal" }));
    expect(onDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "kb_article",
        title: "Missing refund guide",
      }),
    );
  });
});
