import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { GuidanceFilterToggle } from "./guidance-filter-toggle";

describe("GuidanceFilterToggle", () => {
  it("renders filter options and notifies when another assistant is selected", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <GuidanceFilterToggle filter="all" onChange={onChange} />,
    );

    expect(view.getByRole("button", { name: "All" })).toBeVisible();
    expect(view.getByRole("button", { name: "Customer Agent" })).toBeVisible();
    expect(view.getByRole("button", { name: "Copilot" })).toBeVisible();

    fireEvent.click(view.getByRole("button", { name: "Copilot" }));
    expect(onChange).toHaveBeenCalledWith("copilot");
  });
});
