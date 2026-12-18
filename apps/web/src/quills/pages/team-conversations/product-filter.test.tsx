import { expect, it, vi } from "vite-plus/test";
import { choose } from "../../test/actions";
import { renderComponent } from "../../test/render";
import { ProductFilter } from "./product-filter";
it("can clear the product filter even when the product list is unavailable", async () => {
  const onChange = vi.fn();
  renderComponent(<ProductFilter value="unassigned" onChange={onChange} />);
  await choose("Product", "All products");
  expect(onChange).toHaveBeenCalledWith(undefined);
});
it("hides an unused filter in workspaces without products", () => {
  const view = renderComponent(
    <ProductFilter products={[]} onChange={vi.fn()} />,
  );
  expect(view.queryByRole("combobox")).toBeNull();
});
