import { DndContext } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { ArticleListPanel } from "./article-list-panel";

describe("ArticleListPanel", () => {
  it("renders empty state when no articles match", () => {
    const view = renderComponent(
      <DndContext>
        <ArticleListPanel
          groups={[]}
          isTrash={false}
          activeId={null}
          selectedIds={new Set()}
          canCreate
          canUpdate
          reorderable={false}
          hasNextPage={false}
          isFetchingNextPage={false}
          actionProblem={null}
          articleHref={(id) => `/feedback/w/help-center/${id}`}
          onToggleSelect={vi.fn()}
          onPeek={vi.fn()}
          onOpen={vi.fn()}
          onReorderArticle={vi.fn()}
          onCreateArticle={vi.fn()}
          onLoadMore={vi.fn()}
        />
      </DndContext>,
    );
    expect(
      view.getByRole("button", { name: /new article/i }),
    ).toBeInTheDocument();
  });

  it("renders grouped articles when present", () => {
    const article = getHelpCenterArticleFixture.ok({ title: "Welcome guide" });
    const view = renderComponent(
      <DndContext>
        <ArticleListPanel
          groups={[{ id: "all", label: "Articles", items: [article] }]}
          isTrash={false}
          activeId={null}
          selectedIds={new Set()}
          canCreate
          canUpdate
          reorderable={false}
          hasNextPage={false}
          isFetchingNextPage={false}
          actionProblem={null}
          articleHref={(id) => `/feedback/w/help-center/${id}`}
          onToggleSelect={vi.fn()}
          onPeek={vi.fn()}
          onOpen={vi.fn()}
          onReorderArticle={vi.fn()}
          onCreateArticle={vi.fn()}
          onLoadMore={vi.fn()}
        />
      </DndContext>,
    );
    expect(
      view.getByRole("link", { name: "Welcome guide" }),
    ).toBeInTheDocument();
  });
});
