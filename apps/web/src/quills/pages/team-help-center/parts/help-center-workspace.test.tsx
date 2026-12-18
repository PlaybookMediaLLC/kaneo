import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { renderComponent } from "../../../test/render";
import { HelpCenterWorkspace } from "./help-center-workspace";

describe("HelpCenterWorkspace", () => {
  it("renders sidebar categories and article list together", () => {
    const category = {
      ...getHelpCenterCategoryFixture.ok({ name: "Billing" }),
      articleCount: 1,
      publishedArticleCount: 1,
      recursiveArticleCount: 1,
      recursivePublishedArticleCount: 1,
    };
    const article = getHelpCenterArticleFixture.ok({
      title: "Download invoices",
    });
    const view = renderComponent(
      <HelpCenterWorkspace
        workspaceId="workspace_test_1"
        categories={[category]}
        deletedCategories={[]}
        articles={[article]}
        groups={[{ id: "all", label: "Articles", items: [article] }]}
        orderedIds={[article.id]}
        isTrash={false}
        activeTab="articles"
        loading={false}
        problem={null}
        actionProblem={null}
        activeId={null}
        selectedIds={new Set()}
        canCreate
        canUpdate
        canDelete
        canManage
        canReorderArticles={false}
        hasNextPage={false}
        isFetchingNextPage={false}
        bulkBusy={false}
        restoringCategoryId={null}
        articleHref={(id) => `/feedback/workspace_test_1/help-center/${id}`}
        onRetry={vi.fn()}
        onSelectAll={vi.fn()}
        onSelectCategory={vi.fn()}
        onSelectTrash={vi.fn()}
        onSelectTab={vi.fn()}
        onCreateCategory={vi.fn()}
        onEditCategory={vi.fn()}
        onDeleteCategory={vi.fn()}
        onRestoreCategory={vi.fn()}
        onDropAction={vi.fn()}
        onToggleSelect={vi.fn()}
        onClearSelection={vi.fn()}
        onPeek={vi.fn()}
        onOpenArticle={vi.fn()}
        onCreateArticle={vi.fn()}
        onLoadMore={vi.fn()}
        onBulkPublish={vi.fn()}
        onBulkUnpublish={vi.fn()}
        onBulkMove={vi.fn()}
        onBulkDelete={vi.fn()}
        onBulkRestore={vi.fn()}
      />,
    );
    expect(view.getByRole("button", { name: /^Billing/i })).toBeInTheDocument();
    expect(
      view.getByRole("link", { name: "Download invoices" }),
    ).toBeInTheDocument();
  });
});
