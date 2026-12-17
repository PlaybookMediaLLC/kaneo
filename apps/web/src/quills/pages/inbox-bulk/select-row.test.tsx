import { fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vite-plus/test";
import { renderComponent } from "../../test/render";
import { SelectRow } from "./select-row";
import { SelectionContext } from "./selection-context";

it("opens the bulk menu only for a selected row outside a pending update", () => {
  const show = vi.fn(),
    toggle = vi.fn();
  const render = (ids: string[], pending = false) => (
    <SelectionContext.Provider
      value={{ selected: new Set(ids), pending, show, toggle }}
    >
      <SelectRow name="Billing" id="c1">
        <span>Billing</span>
      </SelectRow>
    </SelectionContext.Provider>
  );
  const view = renderComponent(render([]));
  fireEvent.contextMenu(view.getByText("Billing"));
  expect(show).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole("checkbox"), { shiftKey: true });
  expect(toggle).toHaveBeenCalledWith("c1", true);
  view.rerender(render(["c1"]));
  expect(fireEvent.contextMenu(view.getByText("Billing"))).toBe(false);
  expect(show).toHaveBeenCalledTimes(1);
  view.rerender(render(["c1"], true));
  fireEvent.contextMenu(view.getByText("Billing"));
  expect(show).toHaveBeenCalledTimes(1);
});
