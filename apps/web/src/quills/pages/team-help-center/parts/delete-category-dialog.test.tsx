import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { renderComponent } from "../../../test/render";
import { DeleteCategoryDialog } from "./delete-category-dialog";

describe("DeleteCategoryDialog", () => {
  it("shows exact descendant category and recursive article counts", () => {
    const base = {
      ...getHelpCenterCategoryFixture.ok(),
      articleCount: 0,
      publishedArticleCount: 0,
      recursiveArticleCount: 0,
      recursivePublishedArticleCount: 0,
    };
    const root = {
      ...base,
      id: "cat_root",
      parentId: null,
      name: "Account",
      recursiveArticleCount: 7,
    };
    const child = {
      ...base,
      id: "cat_child",
      parentId: "cat_root",
      name: "Security",
      recursiveArticleCount: 3,
    };
    const view = renderComponent(
      <DeleteCategoryDialog
        category={root}
        categories={[root, child]}
        pending={false}
        onClose={vi.fn()}
        onConfirm={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(
      view.getByText(/1 subcategories and 7 articles/i),
    ).toBeInTheDocument();
  });
});
