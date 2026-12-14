import { DndContext } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { renderComponent } from "../../../test/render";
import { CategorySidebar } from "./category-sidebar";

describe("CategorySidebar", () => {
  it("renders navigation items, categories, and hides create button for viewers", () => {
    const category = {
      ...getHelpCenterCategoryFixture.ok({ name: "Guides" }),
      articleCount: 0,
      publishedArticleCount: 0,
      recursiveArticleCount: 0,
      recursivePublishedArticleCount: 0,
    };
    const view = renderComponent(
      <DndContext>
        <CategorySidebar
          categories={[category]}
          deletedCategories={[]}
          showTrash={false}
          activeTab="articles"
          canManage={false}
          onSelectAll={vi.fn()}
          onSelectCategory={vi.fn()}
          onSelectTrash={vi.fn()}
          onSelectTab={vi.fn()}
          onCreateCategory={vi.fn()}
          onEditCategory={vi.fn()}
          onDeleteCategory={vi.fn()}
          onRestoreCategory={vi.fn()}
          onReorderSiblings={vi.fn()}
          onMoveToRoot={vi.fn()}
        />
      </DndContext>,
    );
    expect(
      view.getByRole("button", { name: /all articles/i }),
    ).toBeInTheDocument();
    expect(view.getByRole("button", { name: /insights/i })).toBeInTheDocument();
    expect(view.getByRole("button", { name: /Guides/i })).toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /new category/i }),
    ).not.toBeInTheDocument();
  });
});
