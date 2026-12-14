import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSettingsFixture } from "../../api/team/get-help-center-settings.fixture";
import { listCustomDomainsFixture } from "../../api/team/list-custom-domains.fixture";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { useHelpCenterState } from "./use-help-center-state";

function Probe() {
  const state = useHelpCenterState("workspace_test_1", {});
  return <p>{state.title}</p>;
}

describe("useHelpCenterState", () => {
  it("loads categories, articles, settings, and domains with default title", async () => {
    const api = mockApi();
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(getHelpCenterSettingsFixture.ok());
    api.reply(listCustomDomainsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_test_1" },
          permissions: {
            read: true,
            create: true,
            update: true,
            delete: true,
            manageSettings: true,
            viewRevenue: true,
          },
        }}
      >
        <Probe />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText(/help center/i)).toBeInTheDocument();
  });
});
