import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";
import { ArticlePeekSheet } from "./article-peek-sheet";

describe("ArticlePeekSheet", () => {
  it("loads and displays article preview with public link when published", async () => {
    const api = mockApi();
    api.reply(
      getHelpCenterArticleFixture.ok({
        id: "art_1",
        urlId: 15,
        slug: "sso-setup",
        title: "Configure SSO",
        status: "published",
        content: "## Steps\n\nOpen Settings.",
      }),
    );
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
        <ArticlePeekSheet
          workspaceId="workspace_test_1"
          articleId="art_1"
          defaultLocale="en"
          domains={[]}
          canUpdate
          onClose={vi.fn()}
          onOpenEditor={vi.fn()}
          onTogglePublish={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(await view.findByText("Configure SSO")).toBeInTheDocument();
    expect(
      view.getByRole("link", { name: /view on help center/i }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining(
        "/portal/workspace_test_1/hc/en/articles/15-sso-setup",
      ),
    );
  });
});
