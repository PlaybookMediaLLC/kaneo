import { expect, it } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { TeamHomePage } from "../team-home-page";
import { sample } from "../overview.fixture";
import { getTeamCountsFixture } from "../../../api/team/get-team-counts.fixture";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
function renderBoards(status = 200) {
  const api = mockApi();
  api.reply(sample);
  api.reply({
    items: [1, 2, 3, 4].map((id) => ({
      id: "board_" + id,
      visibleSegmentIds: id === 4 ? ["segment_enterprise"] : null,
      name: "Group " + id,
      postCount: id,
    })),
  });
  api.reply(getTeamCountsFixture.ok());
  api.reply(getSetupStateFixture.ok());
  api.reply(
    status === 200 ? { items: [{ id: "board_1" }] } : { message: "Not found" },
    status,
  );
  api.reply({ notifications: [] });
  const view = renderComponent(
    teamElement(
      <TeamHomePage workspaceId="workspace_test_1" params={{}} search={{}} />,
    ),
  );
  return { view, api };
}

it("keeps teammate links and only offers the portal on boards visible to this viewer", async () => {
  const { view, api } = renderBoards();
  expect(await view.findByText("10%")).toBeVisible();
  const portal = await view.findByRole("link", {
    name: "Open Group 1 in portal",
  });
  expect(portal).toHaveAttribute(
    "href",
    "/portal/workspace_test_1/boards/board_1",
  );
  expect(portal.parentElement?.closest("a")).toBeNull();
  expect(view.getByRole("link", { name: /^Group 1/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts?board=board_1&status=all",
  );
  expect(view.queryByText("Group 4")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Show more boards" }));
  expect(view.getByText("40%")).toBeVisible();
  expect(view.getAllByRole("link", { name: /in portal$/ })).toHaveLength(1);
  const lookups = api.calls("listQuillsPortalBoards");
  expect(lookups).toHaveLength(1);
  expect(new URL(lookups[0].url).searchParams.get("counts")).toBe("false");
  expect(view.getByRole("link", { name: /Group 4/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts?board=board_4&status=all",
  );
  fireEvent.click(view.getByRole("button", { name: "Show fewer boards" }));
  expect(view.queryByText("Group 4")).toBeNull();
});

it("keeps the teammate board available when the portal is off", async () => {
  const { view, api } = renderBoards(404);
  expect(await view.findByRole("link", { name: /^Group 1/ })).toHaveAttribute(
    "href",
    "/feedback/workspace_test_1/posts?board=board_1&status=all",
  );
  expect(api.calls("listQuillsPortalBoards")).toHaveLength(1);
  expect(view.queryByRole("link", { name: /in portal$/ })).toBeNull();
});
