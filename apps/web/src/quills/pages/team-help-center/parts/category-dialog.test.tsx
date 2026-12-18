import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterCategoriesFixture } from "../../../api/team/list-help-center-categories.fixture";
import { renderComponent } from "../../../test/render";
import { CategoryDialog } from "./category-dialog";

describe("CategoryDialog", () => {
  it("renders create mode without translations tab", () => {
    const view = renderComponent(
      <CategoryDialog
        workspaceId="workspace_test_1"
        open
        onOpenChange={vi.fn()}
        category={null}
        categories={listHelpCenterCategoriesFixture.ok().categories}
        additionalLocales={["fr"]}
        canManage
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(
      view.getByRole("heading", { name: /new category/i }),
    ).toBeInTheDocument();
    expect(
      view.queryByRole("tab", { name: /translations/i }),
    ).not.toBeInTheDocument();
  });
});
