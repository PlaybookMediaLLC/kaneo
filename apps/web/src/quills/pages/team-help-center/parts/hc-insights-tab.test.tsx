import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSearchInsightsFixture } from "../../../api/team/get-help-center-search-insights.fixture";
import { listHelpCenterArticlePerformanceFixture } from "../../../api/team/list-help-center-article-performance.fixture";
import { listHelpCenterSearchSynonymsFixture } from "../../../api/team/list-help-center-search-synonyms.fixture";
import { listHelpCenterSearchTermsFixture } from "../../../api/team/list-help-center-search-terms.fixture";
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

import { HcInsightsTab } from "./hc-insights-tab";

describe("HcInsightsTab", () => {
  it("loads search insights, top terms, article analytics, and synonyms", async () => {
    const api = mockApi();
    api.reply(getHelpCenterSearchInsightsFixture.ok());
    api.reply(listHelpCenterSearchTermsFixture.ok());
    api.reply(listHelpCenterArticlePerformanceFixture.ok());
    api.reply(listHelpCenterSearchSynonymsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcInsightsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/Total searches/i)).toBeInTheDocument();
  });
});
