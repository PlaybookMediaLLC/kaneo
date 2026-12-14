import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { StatusAffectedPicker } from "./status-affected-picker";

describe("StatusAffectedPicker", () => {
  it("toggles component selection", () => {
    const onToggle = vi.fn();
    const view = renderComponent(
      <StatusAffectedPicker
        components={[{ id: "c1", name: "API" }]}
        selected={{}}
        onToggle={onToggle}
        onStatusChange={() => {}}
      />,
    );
    fireEvent.click(view.getByText("API"));
    expect(onToggle).toHaveBeenCalledWith("c1", true);
  });
});
