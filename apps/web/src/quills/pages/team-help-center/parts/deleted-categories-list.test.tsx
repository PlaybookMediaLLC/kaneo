import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterCategoryFixture } from "../../../api/team/get-help-center-category.fixture";
import { renderComponent } from "../../../test/render";
import { DeletedCategoriesList } from "./deleted-categories-list";

describe("DeletedCategoriesList", () => {
  it("renders deleted categories and triggers restore for admins", () => {
    const onRestore = vi.fn();
    const cat = {
      ...getHelpCenterCategoryFixture.ok({ name: "Legacy Docs" }),
      articleCount: 0,
      publishedArticleCount: 0,
      recursiveArticleCount: 0,
      recursivePublishedArticleCount: 0,
    };
    const view = renderComponent(
      <DeletedCategoriesList
        categories={[cat]}
        canManage
        onRestore={onRestore}
      />,
    );
    expect(view.getByText("Legacy Docs")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /restore/i }));
    expect(onRestore).toHaveBeenCalledWith(cat);
  });
});
