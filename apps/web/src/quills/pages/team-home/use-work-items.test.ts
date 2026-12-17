import { expect, it } from "vite-plus/test";
import { renderHome } from "./overview.fixture";
it("routes triage to the review status and limits the inbound-email action to managers", async () => {
  const view = renderHome({ permissions: { manageSettings: false } });
  expect(
    await view.findByRole("link", { name: /Start triage/ }),
  ).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts?statusId=status_1",
  );
  expect(view.queryByRole("link", { name: /Connect inbox/ })).toBeNull();
});
