import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSettingsFixture } from "../../../api/team/get-help-center-settings.fixture";
import { listHelpCenterArticlesFixture } from "../../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../../api/team/list-help-center-categories.fixture";
import { listHelpCenterRedirectRulesFixture } from "../../../api/team/list-help-center-redirect-rules.fixture";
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

import { HcSettingsTab } from "./hc-settings-tab";

describe("HcSettingsTab", () => {
  it("loads help center settings and redirect rules", async () => {
    const api = mockApi();
    api.reply(getHelpCenterSettingsFixture.ok());
    api.reply(listHelpCenterRedirectRulesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(listHelpCenterCategoriesFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcSettingsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/^Redirect rules$/i)).toBeInTheDocument();
  });
});
