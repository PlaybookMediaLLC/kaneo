import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { fireEvent } from "@testing-library/react";
import { choose } from "../../../test/actions";
import { ProductDestinations } from "./product-destinations";
it("keeps eligible collections from earlier pages when loading more choices", async () => {
  const api = mockApi();
  api.reply({ brands: [] });
  api.reply({ teams: [], members: [] });
  api.reply({
    categories: [{ id: "one", name: "First", isPublic: true, segmentIds: [] }],
    nextOffset: 100,
  });
  api.reply({
    categories: [{ id: "two", name: "Second", isPublic: true, segmentIds: [] }],
    nextOffset: null,
  });
  const setSelected = vi.fn();
  const view = renderComponent(
    teamElement(
      <ProductDestinations
        workspaceId="acme"
        current={null}
        products={[]}
        selected={{
          brandId: "",
          teamId: "",
          helpCategoryId: "",
          publicBoardId: "",
          memberBoardId: "",
        }}
        setSelected={setSelected}
        adopt={false}
        setAdopt={vi.fn()}
      />,
    ),
  );
  fireEvent.click(await view.findByRole("button", { name: "Load more" }));
  await view.findByRole("combobox", { name: "Public help collection" });
  await choose("Public help collection", "First");
  expect(setSelected.mock.calls[0]?.[0]({})).toEqual({ helpCategoryId: "one" });
});
