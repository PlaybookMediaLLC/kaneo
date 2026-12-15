import { DndContext } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { ArticleRow } from "./article-row";

describe("ArticleRow", () => {
  it("renders article metadata and hides selection controls in viewer mode", () => {
    const article = getHelpCenterArticleFixture.ok({
      title: "Reset your password",
      category: { id: "c1", urlId: 1, slug: "account", name: "Account" },
    });
    const view = renderComponent(
      <DndContext>
        <ArticleRow
          article={article}
          href="/feedback/workspace_test_1/help-center/a1"
          active={false}
          checked={false}
          canEdit={false}
          reorderable={false}
          canMoveUp={false}
          canMoveDown={false}
          onToggleSelect={vi.fn()}
          onPeek={vi.fn()}
          onOpen={vi.fn()}
          onMoveUp={vi.fn()}
          onMoveDown={vi.fn()}
        />
      </DndContext>,
    );
    expect(
      view.getByRole("link", { name: "Reset your password" }),
    ).toBeInTheDocument();
    expect(view.getByText("Account")).toBeInTheDocument();
    expect(view.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
