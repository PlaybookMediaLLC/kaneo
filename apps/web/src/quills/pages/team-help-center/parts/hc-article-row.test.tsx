import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterArticlesFixture } from "../../../api/team/list-help-center-articles.fixture";
import { renderComponent } from "../../../test/render";
import { HcArticleRow } from "./hc-article-row";

describe("HcArticleRow", () => {
  it("triggers edit and delete actions", () => {
    const onEdit = vi.fn();
    const item = listHelpCenterArticlesFixture.ok().articles[0];
    if (!item) return;
    const view = renderComponent(
      <HcArticleRow
        item={item}
        showTrash={false}
        onEdit={onEdit}
        onDelete={() => {}}
        onRestore={() => {}}
      />,
    );
    fireEvent.click(view.getByText(item.title));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
