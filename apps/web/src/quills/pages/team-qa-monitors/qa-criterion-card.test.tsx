import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaCriterionCard } from "./qa-criterion-card";
import { createEmptyCriterion } from "./qa-scorecard-helpers";

describe("QaCriterionCard", () => {
  it("updates criterion fields and triggers removal when allowed", () => {
    const onUpdate = vi.fn();
    const onRemove = vi.fn();
    const view = renderComponent(
      <QaCriterionCard
        criterion={createEmptyCriterion(1)}
        canRemove
        onUpdate={onUpdate}
        onRemove={onRemove}
      />,
    );

    fireEvent.change(view.getByLabelText("Criterion name"), {
      target: { value: "Accuracy" },
    });
    expect(onUpdate).toHaveBeenCalledWith({ name: "Accuracy" });

    fireEvent.click(view.getByRole("button", { name: "Remove criterion" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
