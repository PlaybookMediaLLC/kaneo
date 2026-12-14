import { DndContext } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { renderComponent } from "../../../test/render";
import { CategoryTreeItem } from "./category-tree-item";

describe("CategoryTreeItem", () => {
  it("hides drag handle and actions menu for viewers without manageSettings", () => {
    const category = {
      ...getHelpCenterCategoryFixture.ok({ name: "Billing" }),
      articleCount: 4,
      publishedArticleCount: 4,
      recursiveArticleCount: 4,
      recursivePublishedArticleCount: 4,
    };
    const view = renderComponent(
      <DndContext>
        <CategoryTreeItem
          category={category}
          depth={0}
          hasChildren={false}
          collapsed={false}
          selected={false}
          canManage={false}
          canMoveUp={false}
          canMoveDown={false}
          onSelect={vi.fn()}
          onToggleCollapse={vi.fn()}
          onEdit={vi.fn()}
          onAddSubcategory={vi.fn()}
          onMoveUp={vi.fn()}
          onMoveDown={vi.fn()}
          onMoveToRoot={vi.fn()}
          onDelete={vi.fn()}
        />
      </DndContext>,
    );
    expect(view.getByRole("button", { name: /Billing/i })).toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /drag/i }),
    ).not.toBeInTheDocument();
  });
});
