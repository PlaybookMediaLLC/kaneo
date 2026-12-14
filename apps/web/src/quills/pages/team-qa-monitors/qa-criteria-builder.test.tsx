import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaCriteriaBuilder } from "./qa-criteria-builder";
import { createEmptyCriterion } from "./qa-scorecard-helpers";

describe("QaCriteriaBuilder", () => {
  it("adds, updates, and removes rubric criteria", () => {
    const onChange = vi.fn();
    const initial = [createEmptyCriterion(1)];
    const view = renderComponent(
      <QaCriteriaBuilder criteria={initial} onChange={onChange} />,
    );

    fireEvent.change(view.getByLabelText("Criterion name"), {
      target: { value: "Tone" },
    });
    expect(onChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ name: "Tone" }),
    ]);

    fireEvent.click(view.getByRole("button", { name: "Add criterion" }));
    expect(onChange.mock.calls.at(-1)?.[0]).toHaveLength(2);
  });

  it("removes a criterion when more than one exists", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <QaCriteriaBuilder
        criteria={[createEmptyCriterion(1), createEmptyCriterion(2)]}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      view.getAllByRole("button", { name: "Remove criterion" })[0]!,
    );
    expect(onChange.mock.calls[0]?.[0]).toHaveLength(1);
  });
});
