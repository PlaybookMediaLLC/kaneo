import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { draftFromArticle } from "../article-save";
import { ArticleContentWorkspace } from "./article-content-workspace";

describe("ArticleContentWorkspace", () => {
  it("renders title, body editor, properties sidebar, and stale-remote notice when triggered", () => {
    const article = getHelpCenterArticleFixture.ok({
      title: "Configure webhooks",
      content: "Add a signing secret.",
    });
    const view = renderComponent(
      <ArticleContentWorkspace
        workspaceId="workspace_test_1"
        article={article}
        draft={draftFromArticle(article)}
        defaultLocale="en"
        categories={[]}
        linkableArticles={[]}
        translations={undefined}
        aiDrafts={{}}
        feedbackReasons={[]}
        publicUrl={null}
        validationKey={null}
        slugError={null}
        problem={null}
        staleRemote
        canEdit
        canDelete
        deleting={false}
        onDraftChange={vi.fn()}
        onStatusChange={vi.fn()}
        onReloadRemote={vi.fn()}
        onOpenLocale={vi.fn()}
        onDelete={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(view.getByDisplayValue("Configure webhooks")).toBeInTheDocument();
    expect(
      view.getByRole("button", { name: /reload latest/i }),
    ).toBeInTheDocument();
  });
});
