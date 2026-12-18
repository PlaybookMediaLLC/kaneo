import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterCategoriesFixture } from "../../../api/team/list-help-center-categories.fixture";
import { renderComponent } from "../../../test/render";
import { BulkArticleBar } from "./bulk-article-bar";

describe("BulkArticleBar", () => {
  it("renders bulk publish and delete actions and invokes callbacks", () => {
    const onPublish = vi.fn();
    const onClear = vi.fn();
    const view = renderComponent(
      <BulkArticleBar
        count={2}
        isTrash={false}
        busy={false}
        canUpdate
        canDelete
        categories={listHelpCenterCategoriesFixture.ok().categories}
        onPublish={onPublish}
        onUnpublish={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
        onRestore={vi.fn()}
        onClear={onClear}
      />,
    );
    expect(view.getByText(/2 selected/i)).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /^publish$/i }));
    expect(onPublish).toHaveBeenCalledTimes(1);
    fireEvent.click(view.getByRole("button", { name: /clear selection/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
