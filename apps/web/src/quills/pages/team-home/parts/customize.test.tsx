import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { choose } from "../../../test/actions";
import { renderComponent, teamElement } from "../../../test/render";
import { preset } from "../layout";
import { Customize } from "./customize";
it("selects a product layout and restores workspace defaults", async () => {
  const save = vi.fn();
  const view = renderComponent(
    teamElement(<Customize layout={preset("general")} save={save} />),
  );
  fireEvent.click(view.getByRole("button", { name: "Customize" }));
  await view.findByRole("combobox", { name: "Work focus" });
  await choose("Work focus", "Product management");
  expect(save).toHaveBeenCalledWith(preset("product"));
  fireEvent.click(view.getByText("Restore defaults"));
  expect(save).toHaveBeenLastCalledWith(null);
});
