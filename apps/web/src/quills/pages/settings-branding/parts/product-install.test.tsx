import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { createSupportProductFixture } from "../../../api/team/create-support-product.fixture";
import { ProductInstall } from "./product-install";
it("provides the workspace and permanent slug for widget setup", () => {
  const product = createSupportProductFixture.ok({
    slug: "shots",
    publicBoardId: "open",
  });
  const view = renderComponent(
    <ProductInstall workspaceId="acme" product={product} />,
  );
  expect(view.getByText(/Quills.init/)).toHaveTextContent(
    '"workspace": "acme"',
  );
  expect(view.getByText(/Quills.init/)).toHaveTextContent('"product": "shots"');
  expect(
    view.getByRole("link", { name: "Public feedback board" }),
  ).toHaveAttribute("href", "/portal/acme/boards/open?product=shots");
});
