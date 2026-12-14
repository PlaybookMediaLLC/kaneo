import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { DisplayOptionsPopover } from "./display-options-popover";

describe("DisplayOptionsPopover", () => {
  it("opens display options and lets the teammate change grouping", () => {
    const onDisplayChange = vi.fn();
    const view = renderComponent(
      <DisplayOptionsPopover
        display={{ groupBy: "none", orderBy: "updated" }}
        onDisplayChange={onDisplayChange}
        canManualOrder
        views={[]}
        onApplyView={vi.fn()}
        onOpenSaveView={vi.fn()}
        onRemoveView={vi.fn()}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /display/i }));
    fireEvent.click(view.getByRole("button", { name: /category/i }));
    expect(onDisplayChange).toHaveBeenCalledWith({
      groupBy: "category",
      orderBy: "updated",
    });
  });
});
