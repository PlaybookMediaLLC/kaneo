import { describe, expect, it } from "vite-plus/test";
import { getAssistantSettingsFixture } from "../../api/team/get-assistant-settings.fixture";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import { getHelpCenterSettingsFixture } from "../../api/team/get-help-center-settings.fixture";
import { listCustomDomainsFixture } from "../../api/team/list-custom-domains.fixture";
import { listHelpCenterArticleFeedbackReasonsFixture } from "../../api/team/list-help-center-article-feedback-reasons.fixture";
import { listHelpCenterArticleTranslationsFixture } from "../../api/team/list-help-center-article-translations.fixture";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderComponent } from "../../test/render";
import { useArticleEditor } from "./use-article-editor";

function Probe() {
  const editor = useArticleEditor(
    "workspace_test_1",
    { articleId: "article_1" },
    {},
  );
  return <p>{editor.current?.title ?? "loading"}</p>;
}

describe("useArticleEditor", () => {
  it("loads the article and companion metadata", async () => {
    const api = mockApi();
    api.reply(getHelpCenterArticleFixture.ok({ title: "Billing FAQ" }));
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(listHelpCenterArticleTranslationsFixture.ok());
    api.reply(listHelpCenterArticleFeedbackReasonsFixture.ok());
    api.reply(getHelpCenterSettingsFixture.ok());
    api.reply(listCustomDomainsFixture.ok());
    api.reply(getAssistantSettingsFixture.ok());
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
    expect(await view.findByText("Billing FAQ")).toBeInTheDocument();
  });
});
