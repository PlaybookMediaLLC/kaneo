import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MacroToolbar } from "./macro-toolbar";

describe("MacroToolbar", () => {
  it("switches surface tab and updates search query", () => {
    const onSurfaceChange = vi.fn();
    const onSearchChange = vi.fn();
    const view = renderComponent(
      <MacroToolbar
        surface="all"
        search=""
        onSurfaceChange={onSurfaceChange}
        onSearchChange={onSearchChange}
      />,
    );
    fireEvent.click(view.getByRole("tab", { name: "Support" }));
    expect(onSurfaceChange).toHaveBeenCalledWith("support");
    fireEvent.change(
      view.getByLabelText("Search macros by name or reply text..."),
      { target: { value: "refund" } },
    );
    expect(onSearchChange).toHaveBeenCalledWith("refund");
  });
});
