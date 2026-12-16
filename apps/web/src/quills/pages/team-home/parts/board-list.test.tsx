import { expect, it } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { TeamHomePage } from "../team-home-page";
import { sample } from "../overview.fixture";
import { getTeamCountsFixture } from "../../../api/team/get-team-counts.fixture";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
it("expands the loaded boards and reports shares across the visible total", async () => {
  const api = mockApi();
  api.reply(sample);
  api.reply({
    items: [1, 2, 3, 4].map((id) => ({
      id: String(id),
      name: "Group " + id,
      postCount: id,
    })),
  });
  api.reply(getTeamCountsFixture.ok());
  api.reply(getSetupStateFixture.ok());
  api.reply({ notifications: [] });
  const view = renderComponent(
    teamElement(
      <TeamHomePage workspaceId="workspace_test_1" params={{}} search={{}} />,
    ),
  );
  expect(await view.findByText("10%")).toBeVisible();
  expect(view.queryByText("Group 4")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Show more boards" }));
  expect(view.getByText("40%")).toBeVisible();
  expect(view.getByRole("link", { name: /Group 4/ })).toHaveAttribute(
    "href",
    "/portal/workspace_test_1/boards/4",
  );
  fireEvent.click(view.getByRole("button", { name: "Show fewer boards" }));
  expect(view.queryByText("Group 4")).toBeNull();
});
