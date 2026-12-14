import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { RejectActionBar } from "./reject-action-bar";

describe("RejectActionBar", () => {
  it("updates reason and invokes confirm and cancel callbacks", () => {
    const onReasonChange = vi.fn();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const view = renderComponent(
      <RejectActionBar
        reason="Draft reason"
        deciding={false}
        onReasonChange={onReasonChange}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    fireEvent.change(view.getByLabelText("Rejection reason (optional)"), {
      target: { value: "Updated reason" },
    });
    expect(onReasonChange).toHaveBeenCalledWith("Updated reason");

    fireEvent.click(view.getByRole("button", { name: "Confirm rejection" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(view.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
