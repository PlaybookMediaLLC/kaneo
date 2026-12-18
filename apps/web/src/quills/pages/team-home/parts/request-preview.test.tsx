import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { getPostFixture } from "../../../api/team/get-post.fixture";
import { RequestPreview } from "./request-preview";
it("opens the full post at the scoped address", async () => {
  mockApi().reply(
    getPostFixture.ok({ id: "post_3", title: "Bulk edits", commentCount: 3 }),
  );
  const view = renderComponent(
    teamElement(<RequestPreview id="post_3" close={vi.fn()} />),
  );
  expect(
    await view.findByRole("link", { name: "Open request" }),
  ).toHaveAttribute("href", "/feedback/workspace_test_1/posts/post_3");
  expect(view.getByText("Comments 3")).toBeVisible();
});
