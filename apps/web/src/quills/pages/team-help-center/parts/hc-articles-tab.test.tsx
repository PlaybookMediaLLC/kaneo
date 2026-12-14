import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterArticlesFixture } from "../../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../../api/team/list-help-center-categories.fixture";
import { mockApi } from "../../../test/mock-api";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

import { HcArticlesTab } from "./hc-articles-tab";

describe("HcArticlesTab", () => {
  it("loads categories and articles", async () => {
    const api = mockApi();
    const cats = listHelpCenterCategoriesFixture.ok();
    const arts = listHelpCenterArticlesFixture.ok();
    api.reply(cats);
    api.reply(arts);
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcArticlesTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    if (arts.articles[0]) {
      expect(await view.findByText(arts.articles[0].title)).toBeInTheDocument();
    }
  });
});
