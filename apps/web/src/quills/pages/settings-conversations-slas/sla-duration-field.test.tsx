import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SlaDurationField } from "./sla-duration-field";

describe("SlaDurationField", () => {
  it("updates amount and shows locked hint when lockedNonEmpty is true", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <SlaDurationField
        label="First response"
        value={{ amount: "15", unit: "minutes" }}
        lockedNonEmpty
        onChange={onChange}
      />,
    );
    expect(
      view.getByText("Once set, a target can be updated but not removed."),
    ).toBeVisible();
    fireEvent.change(view.getByLabelText("First response Duration value"), {
      target: { value: "30" },
    });
    expect(onChange).toHaveBeenCalledWith({ amount: "30", unit: "minutes" });
  });
});
