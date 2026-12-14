import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcCategoryRow } from "./hc-category-row";

describe("HcCategoryRow", () => {
  it("selects category on click", () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <ul>
        <HcCategoryRow
          node={{
            category: {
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
              articleCount: 1,
              publishedArticleCount: 1,
              recursiveArticleCount: 1,
              recursivePublishedArticleCount: 1,
            },
            depth: 0,
            siblingIndex: 0,
            siblingCount: 1,
          }}
          selected={false}
          showTrash={false}
          canManage
          onSelect={onSelect}
          onEdit={() => {}}
          onDelete={() => {}}
          onRestore={() => {}}
          onMove={() => {}}
        />
      </ul>,
    );
    fireEvent.click(view.getByText("Billing"));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
