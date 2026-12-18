import { expect, it } from "vite-plus/test";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
import { renderComponent, teamElement } from "../../../test/render";
import { TeamHomePage } from "../team-home-page";
import { prepareHome } from "../overview.fixture";
it("hides announcement actions with the changelog module off", async () => {
  prepareHome({ ...getSetupStateFixture.ok().modules, changelog: false });
  const view = renderComponent(
    teamElement(
      <TeamHomePage workspaceId="workspace_test_1" params={{}} search={{}} />,
    ),
  );
  expect(await view.findByText("New feedback")).toBeVisible();
  expect(view.queryByRole("button", { name: /Draft changelog/ })).toBeNull();
  expect(view.queryByRole("dialog")).toBeNull();
});
