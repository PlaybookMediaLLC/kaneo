import { expect, it } from "vite-plus/test";
import { getPortalProductFixture } from "../../api/portal/get-portal-product.fixture";
import { renderComponent } from "../../test/render";
import { ProductHeader } from "./product-header";
it("links to configured destinations with the product slug", () => {
  const product = getPortalProductFixture.ok({
    slug: "shots",
    publicBoardId: "open",
    collection: "start",
  });
  const view = renderComponent(
    <ProductHeader workspaceId="acme" product={product} />,
  );
  expect(view.getByRole("link", { name: "Share feedback" })).toHaveAttribute(
    "href",
    "/portal/acme/boards/open?product=shots",
  );
  expect(view.getByRole("link", { name: "Help center" })).toHaveAttribute(
    "href",
    "/portal/acme/hc/en/collections/start?product=shots",
  );
  expect(view.queryByRole("link", { name: "Signed-in feedback" })).toBeNull();
});
