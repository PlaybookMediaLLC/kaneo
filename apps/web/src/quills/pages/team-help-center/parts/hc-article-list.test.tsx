import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterArticlesFixture } from "../../../api/team/list-help-center-articles.fixture";
import { renderComponent } from "../../../test/render";
import { HcArticleList } from "./hc-article-list";

describe("HcArticleList", () => {
  it("renders articles and calls onEdit when clicked", () => {
    const onEdit = vi.fn();
    const fixture = listHelpCenterArticlesFixture.ok();
    const view = renderComponent(
      <HcArticleList
        articles={fixture.articles}
        loading={false}
        problem={null}
        search=""
        status="all"
        showTrash={false}
        canCreate
        onRetry={() => {}}
        onSearchChange={() => {}}
        onStatusChange={() => {}}
        onToggleTrash={() => {}}
        onCreate={() => {}}
        onEdit={onEdit}
        onDelete={() => {}}
        onRestore={() => {}}
      />,
    );
    const first = fixture.articles[0];
    if (first) {
      fireEvent.click(view.getByText(first.title));
      expect(onEdit).toHaveBeenCalledWith(first.id);
    }
  });
});
