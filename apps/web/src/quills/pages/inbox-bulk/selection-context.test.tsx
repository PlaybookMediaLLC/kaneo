import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SelectRow } from "./select-row";
import { SelectionContext } from "./selection-context";

it("enables selection within its provider without changing adjacent standalone rows", () => {
  const view = renderComponent(
    <>
      <SelectionContext.Provider
        value={{
          selected: new Set(["a"]),
          pending: false,
          show: vi.fn(),
          toggle: vi.fn(),
        }}
      >
        <SelectRow id="a" name="Inner">
          <span>Inner</span>
        </SelectRow>
      </SelectionContext.Provider>
      <SelectRow id="a" name="Outer">
        <span>Outer</span>
      </SelectRow>
    </>,
  );
  expect(view.getByRole("checkbox", { name: "Select Inner" })).toBeChecked();
  expect(view.getByText("Outer")).toBeVisible();
  expect(view.queryByRole("checkbox", { name: "Select Outer" })).toBeNull();
});
