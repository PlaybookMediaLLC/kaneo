import { expect, it } from "vite-plus/test";
import { renderComponent, teamElement } from "../../../test/render";
import { preset } from "../layout";
import { DashboardGrid } from "./dashboard-grid";
it("keeps activity separate and omits hidden sections", () => {
  const layout = preset("general");
  layout.hidden = ["health"];
  const blocks = {
    attention: "Inbox",
    boards: "Boards",
    activity: "Updates",
    feedback: null,
    announce: null,
    health: "Private",
    setup: null,
    conversations: null,
    trending: null,
  };
  const view = renderComponent(
    teamElement(<DashboardGrid blocks={blocks} layout={layout} />),
  );
  expect(view.queryByText("Private")).toBeNull();
  expect(view.getByText("Inbox").parentElement).toBe(
    view.getByText("Boards").parentElement,
  );
  expect(view.getByText("Updates").parentElement).not.toBe(
    view.getByText("Boards").parentElement,
  );
});
