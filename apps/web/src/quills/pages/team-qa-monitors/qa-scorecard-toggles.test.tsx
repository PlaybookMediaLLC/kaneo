import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { QaScorecardToggles } from "./qa-scorecard-toggles";

describe("QaScorecardToggles", () => {
  it("toggles auto-grade and enabled switches", () => {
    const onAutoGradeChange = vi.fn();
    const onEnabledChange = vi.fn();
    const view = renderComponent(
      <QaScorecardToggles
        id="sc"
        autoGrade={false}
        enabled
        onAutoGradeChange={onAutoGradeChange}
        onEnabledChange={onEnabledChange}
      />,
    );

    const switches = view.getAllByRole("switch");
    fireEvent.click(switches[0]!);
    fireEvent.click(switches[1]!);

    expect(onAutoGradeChange).toHaveBeenCalledWith(true);
    expect(onEnabledChange).toHaveBeenCalledWith(false);
  });
});
