import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { ActivityItem } from "./activity-item";
it("renders a linked notification with its subject and event time", () => {
  const view = renderComponent(
    teamElement(
      <ul>
        <ActivityItem
          name={null}
          title="Vote"
          body={null}
          subject="Imports"
          path="/posts/one"
          time="2026-12-01T00:00:00Z"
          now={Date.parse("2026-12-02T00:00:00Z")}
        />
      </ul>,
    ),
  );
  expect(view.getByRole("link", { name: /Imports/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts/one",
  );
  expect(view.getByText("yesterday")).toBeVisible();
  expect(view.queryByText(/Waiting since/)).toBeNull();
});
