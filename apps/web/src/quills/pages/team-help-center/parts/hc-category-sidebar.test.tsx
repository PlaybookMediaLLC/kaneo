import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcCategorySidebar } from "./hc-category-sidebar";

describe("HcCategorySidebar", () => {
  it("renders categories and triggers selection", () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <HcCategorySidebar
        categories={[
          {
            id: "kb_category_1",
            urlId: 1,
            parentId: null,
            slug: "billing",
            name: "Billing",
            description: null,
            icon: null,
            isPublic: true,
            segmentIds: [],
            position: 0,
            createdAt: "2026-11-18T14:32:05.000Z",
            updatedAt: "2026-11-18T14:32:05.000Z",
            deletedAt: null,
            articleCount: 2,
            publishedArticleCount: 1,
            recursiveArticleCount: 2,
            recursivePublishedArticleCount: 1,
          },
        ]}
        selectedCategoryId={null}
        showTrash={false}
        canManage
        onSelect={onSelect}
        onToggleTrash={() => {}}
        onCreate={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onRestore={() => {}}
        onMove={() => {}}
      />,
    );
    fireEvent.click(view.getByText("Billing"));
    expect(onSelect).toHaveBeenCalledWith("kb_category_1");
  });
});
