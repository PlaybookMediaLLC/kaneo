import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaEvaluationsFilterBar } from "./qa-evaluations-filter-bar";

describe("QaEvaluationsFilterBar", () => {
  it("toggles flagged filter and opens grade dialog when permitted", () => {
    const onFlaggedOnlyChange = vi.fn();
    const onOpenGradeDialog = vi.fn();

    const view = renderComponent(
      <QaEvaluationsFilterBar
        flaggedOnly={false}
        reviewStatus="all"
        channel="all"
        canUpdate
        onFlaggedOnlyChange={onFlaggedOnlyChange}
        onReviewStatusChange={vi.fn()}
        onChannelChange={vi.fn()}
        onOpenGradeDialog={onOpenGradeDialog}
      />,
    );

    fireEvent.click(view.getByRole("switch", { name: "Flagged only" }));
    expect(onFlaggedOnlyChange).toHaveBeenCalledWith(true);

    fireEvent.click(view.getByRole("button", { name: "Grade conversation" }));
    expect(onOpenGradeDialog).toHaveBeenCalledTimes(1);
  });
});
