import { DndContext } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { buildCategoryTree } from "../../../core/help-center-tree";
import { renderComponent } from "../../../test/render";
import { CategoryTreeBranch } from "./category-tree-branch";

describe("CategoryTreeBranch", () => {
  it("renders nested categories", () => {
    const base = getHelpCenterCategoryFixture.ok();
    const tree = buildCategoryTree([
      {
        ...base,
        id: "cat-1",
        name: "Billing",
        parentId: null,
        articleCount: 1,
        publishedArticleCount: 1,
        recursiveArticleCount: 1,
        recursivePublishedArticleCount: 1,
      },
    ]);
    const { getByText } = renderComponent(
      <DndContext>
        <CategoryTreeBranch
          nodes={tree}
          collapsed={new Set()}
          showTrash={false}
          showRedirects={false}
          canManage={false}
          onSelectCategory={vi.fn()}
          onToggleCollapse={vi.fn()}
          onCreateCategory={vi.fn()}
          onEditCategory={vi.fn()}
          onDeleteCategory={vi.fn()}
          onReorderSiblings={vi.fn()}
          onMoveToRoot={vi.fn()}
        />
      </DndContext>,
    );
    expect(getByText("Billing")).toBeInTheDocument();
  });
});
