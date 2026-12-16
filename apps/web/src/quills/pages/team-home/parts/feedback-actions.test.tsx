import { expect, it, vi } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { entry } from "../overview.fixture";
import { FeedbackActions } from "./feedback-actions";
it("never queries statuses or offers changes to a reader", async () => {
  const api = mockApi();
  const view = renderComponent(
    teamElement(
      <FeedbackActions current={null} row={entry} refresh={vi.fn()} />,
      { update: false },
    ),
  );
  fireEvent.click(view.getByRole("button", { name: /CSV export/ }));
  expect(await view.findByText("Open request")).toBeVisible();
  expect(view.queryByText("Change status")).toBeNull();
  expect(api.calls()).toHaveLength(0);
});
