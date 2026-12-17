import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { sample, now } from "../overview.fixture";
import { CustomerQueue } from "./customer-queue";
it("shows the assignee fallback and links to the workspace thread", () => {
  const view = renderComponent(
    teamElement(<CustomerQueue support={sample.support} now={now} />),
  );
  expect(view.getByRole("link", { name: /Jess Lee/ })).toHaveAttribute(
    "href",
    expect.stringContaining("/feedback/workspace_test_1/conversations/conv_1"),
  );
  expect(view.getByText("Unassigned")).toBeVisible();
});
