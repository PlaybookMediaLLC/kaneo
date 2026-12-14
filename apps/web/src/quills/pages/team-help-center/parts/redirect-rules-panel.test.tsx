import { describe, expect, it } from "vite-plus/test";
import { listHelpCenterRedirectRulesFixture } from "../../../api/team/list-help-center-redirect-rules.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { RedirectRulesPanel } from "./redirect-rules-panel";

describe("RedirectRulesPanel", () => {
  it("lists redirect rules and hides creation/deletion for viewers", async () => {
    const api = mockApi();
    api.reply(
      listHelpCenterRedirectRulesFixture.ok({
        rules: [
          {
            id: "rule_1",
            path: "/kb/old-guide",
            targetType: "article",
            targetId: "art_1",
            targetLabel: "Reset password",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        nextOffset: null,
      }),
    );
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
        <RedirectRulesPanel
          workspaceId="workspace_test_1"
          articles={[]}
          categories={[]}
          canManage={false}
        />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText("/kb/old-guide")).toBeInTheDocument();
    expect(view.getByText("Reset password")).toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /add redirect/i }),
    ).not.toBeInTheDocument();
  });
});
