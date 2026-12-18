import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { fireEvent, waitFor } from "@testing-library/react";
import { choose } from "../../../test/actions";
import { ProductEditor } from "./product-editor";
it("keeps an incomplete board pair from creating a product", async () => {
  const api = mockApi();
  api.reply({ brands: [] });
  api.reply({ teams: [], members: [] });
  api.reply({ categories: [], nextOffset: null });
  api.reply({ items: [], nextOffset: null });
  const view = renderComponent(
    teamElement(
      <ProductEditor
        workspaceId="acme"
        current={null}
        products={[]}
        close={vi.fn()}
      />,
    ),
  );
  fireEvent.click(
    await view.findByRole("checkbox", { name: "Connect existing boards" }),
  );
  await view.findByRole("combobox", { name: "Public feedback board" });
  expect(view.queryByRole("button", { name: "Save product" })).toBeNull();
  fireEvent.click(
    view.getByRole("checkbox", { name: "Connect existing boards" }),
  );
  expect(view.getByRole("button", { name: "Save product" })).toBeEnabled();
});

it("lets the manager correct missing destinations and submit again", async () => {
  const api = mockApi();
  api.reply({ brands: [] });
  api.reply({ teams: [], members: [] });
  api.reply({
    categories: [{ id: "gone", name: "Old", isPublic: true, segmentIds: [] }],
    nextOffset: null,
  });
  api.reply({ message: "Not found" }, 404);
  api.reply({ id: "saved" });
  const close = vi.fn();
  const view = renderComponent(
    teamElement(
      <ProductEditor
        workspaceId="acme"
        current={null}
        products={[]}
        close={close}
      />,
    ),
  );
  fireEvent.change(view.getByLabelText("Product name"), {
    target: { value: "Shots" },
  });
  fireEvent.change(view.getByLabelText("Permanent product slug"), {
    target: { value: "shots" },
  });
  await view.findByLabelText("Public help collection");
  await choose("Public help collection", "Old");
  const save = view.getByRole("button", { name: "Save product" });
  fireEvent.click(save);
  await view.findByText(/Could not save this product/);
  await choose("Public help collection", "Workspace default");
  fireEvent.click(save);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const calls = api.calls("createQuillsSupportProduct");
  expect((await calls[0]!.json()).helpCategoryId).toBe("gone");
  expect((await calls[1]!.json()).helpCategoryId).toBeNull();
});
