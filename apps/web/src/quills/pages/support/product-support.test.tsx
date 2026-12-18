import { expect, it } from "vite-plus/test";
import { listMyConversationsFixture } from "../../api/support/list-my-conversations.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { ProductSupport } from "./product-support";
it("keeps ticket history within the selected product", async () => {
  mockApi().reply(listMyConversationsFixture.ok());
  const view = renderPage(
    ({ workspaceId }) => (
      <ProductSupport workspaceId={workspaceId} product="shots" />
    ),
    meta,
    { viewer: { kind: "user", id: "account_test_1" } },
  );
  expect(
    await view.findByRole("link", { name: "View support tickets" }),
  ).toHaveAttribute(
    "href",
    "/portal/workspace_test_1/support/tickets?product=shots",
  );
});
