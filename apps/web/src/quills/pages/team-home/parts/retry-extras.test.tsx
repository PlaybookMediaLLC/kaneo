import { expect, it } from "vite-plus/test";
import { fireEvent } from "@testing-library/react";
import { renderComponent, teamElement } from "../../../test/render";
import { mockApi } from "../../../test/mock-api";
import { TeamHomePage } from "../team-home-page";
import { sample } from "../overview.fixture";
import { listBoardsFixture } from "../../../api/team/list-boards.fixture";
import { getSetupStateFixture } from "../../../api/team/get-setup-state.fixture";
import { getTeamCountsFixture } from "../../../api/team/get-team-counts.fixture";
it("retries only the failed secondary request", async () => {
  const api = mockApi();
  api.reply(sample);
  api.reply(listBoardsFixture.ok());
  api.fail();
  api.reply(getSetupStateFixture.ok());
  api.reply({ notifications: [] });
  const view = renderComponent(
    teamElement(
      <TeamHomePage workspaceId="workspace_test_1" params={{}} search={{}} />,
    ),
  );
  const retry = await view.findByRole("button", {
    name: /Some workspace details/,
  });
  await view.findByText("Activity");
  api.reply(getTeamCountsFixture.ok({ openConversations: 29 }));
  fireEvent.click(retry);
  expect(await view.findByText("29")).toBeVisible();
  expect(
    api.calls().filter((item) => item.url === api.calls()[2]?.url),
  ).toHaveLength(2);
  expect(
    view.queryByRole("button", { name: /Some workspace details/ }),
  ).toBeNull();
});
