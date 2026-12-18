import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { listHelpCenterCategoriesFixture } from "../../../api/team/list-help-center-categories.fixture";
import { renderComponent } from "../../../test/render";
import { draftFromArticle } from "../article-save";
import { ArticlePropertiesSidebar } from "./article-properties-sidebar";

describe("ArticlePropertiesSidebar", () => {
  it("shows slug error and hides delete button for viewers", () => {
    const article = getHelpCenterArticleFixture.ok({
      title: "Guide",
      slug: "guide",
      status: "published",
    });
    const view = renderComponent(
      <ArticlePropertiesSidebar
        article={article}
        draft={draftFromArticle(article)}
        categories={listHelpCenterCategoriesFixture.ok().categories}
        translations={undefined}
        aiDrafts={{}}
        feedbackReasons={[]}
        publicUrl="https://help.acme.test/hc/en/articles/1-guide"
        slugError="The slug is taken"
        canEdit={false}
        canDelete={false}
        deleting={false}
        onDraftChange={vi.fn()}
        onStatusChange={vi.fn()}
        onOpenLocale={vi.fn()}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(view.getByRole("alert")).toHaveTextContent("The slug is taken");
    expect(
      view.queryByRole("button", { name: /delete article/i }),
    ).not.toBeInTheDocument();
  });
});
