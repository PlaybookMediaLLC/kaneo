import { fireEvent, waitFor } from "@testing-library/react";
import { createSupportProductFixture } from "../../../api/team/create-support-product.fixture";
import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { SupportProducts } from "./support-products";
it("does not load products until a settings manager opens the section", () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(<SupportProducts workspaceId="acme" />, {
      manageSettings: false,
    }),
  );
  expect(view.queryByRole("button", { name: "Manage products" })).toBeNull();
  expect(api.calls("listQuillsSupportProducts")).toHaveLength(0);
});

it("retains edits to a second product when a previous save finishes", async () => {
  const api = mockApi();
  const first = createSupportProductFixture.ok({
    slug: "shots",
    name: "Shots",
    color: "#334455",
  });
  const second = { ...first, id: "second", slug: "editor", name: "Editor" };
  const saved = { ...first, name: "Shots Pro" };
  api.reply({ products: [first, second] });
  api.reply({ brands: [] });
  api.reply({ teams: [], members: [] });
  api.reply({ categories: [], nextOffset: null });
  let finish: (body: unknown) => void;
  api.defer(({ resolve }) => {
    finish = resolve;
  });
  api.reply({ brands: [] });
  api.reply({ teams: [], members: [] });
  api.reply({ categories: [], nextOffset: null });
  api.reply({ products: [saved, second] });
  const view = renderComponent(
    teamElement(<SupportProducts workspaceId="acme" />),
  );
  fireEvent.click(view.getByRole("button", { name: "Manage products" }));
  fireEvent.click(await view.findByRole("button", { name: "Shots" }));
  await view.findByLabelText("Default support team");
  fireEvent.change(view.getByLabelText("Product name"), {
    target: { value: "Shots Pro" },
  });
  fireEvent.click(view.getByRole("button", { name: "Save product" }));
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  fireEvent.click(view.getByRole("button", { name: "Editor" }));
  fireEvent.change(view.getByLabelText("Product name"), {
    target: { value: "Editor draft" },
  });
  finish!(saved);
  await view.findByRole("button", { name: "Shots Pro" });
  expect(view.getByLabelText("Product name")).toHaveValue("Editor draft");
});
