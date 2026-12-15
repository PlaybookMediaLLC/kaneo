import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterRedirectRulesFixture } from "../../../api/team/list-help-center-redirect-rules.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { HelpCenterSecondaryPanel } from "./help-center-secondary-panel";

describe("HelpCenterSecondaryPanel", () => {
  it("renders redirect rules when the redirects tab is active", async () => {
    const api = mockApi();
    api.reply(listHelpCenterRedirectRulesFixture.ok({ rules: [] }));
    const view = renderComponent(
      <TeamRuntimeProvider
        value={{
          workspaceId: "workspace_test_1",
          viewer: { kind: "user", id: "user_test_1" },
          permissions: {
            read: true,
            create: false,
            update: false,
            delete: false,
            manageSettings: false,
            viewRevenue: false,
          },
        }}
      >
        <HelpCenterSecondaryPanel
          workspaceId="workspace_test_1"
          activeTab="redirects"
          articles={[]}
          categories={[]}
          canManage={false}
        />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByRole("heading", { name: /redirect rules/i }),
    ).toBeInTheDocument();
  });
});
