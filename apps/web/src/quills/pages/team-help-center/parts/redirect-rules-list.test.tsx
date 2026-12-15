import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { RedirectRulesList } from "./redirect-rules-list";

describe("RedirectRulesList", () => {
  it("renders redirect rules and triggers onDelete for admins", () => {
    const onDelete = vi.fn();
    const rule = {
      id: "rule_1",
      path: "/old/path",
      targetType: "article" as const,
      targetId: "art_1",
      targetLabel: "Setup guide",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const view = renderComponent(
      <RedirectRulesList
        rules={[rule]}
        canManage
        nextOffset={null}
        onDelete={onDelete}
        onLoadMore={vi.fn()}
      />,
    );
    expect(view.getByText("/old/path")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /delete.*\/old\/path/i }));
    expect(onDelete).toHaveBeenCalledWith(rule);
  });

  it("renders Previous and Next pagination buttons when offset > 0 and nextOffset exists", () => {
    const onLoadMore = vi.fn();
    const view = renderComponent(
      <RedirectRulesList
        rules={[]}
        canManage={false}
        offset={50}
        pageSize={50}
        nextOffset={100}
        onDelete={vi.fn()}
        onLoadMore={onLoadMore}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /previous/i }));
    expect(onLoadMore).toHaveBeenCalledWith(0);
    fireEvent.click(view.getByRole("button", { name: /next/i }));
    expect(onLoadMore).toHaveBeenCalledWith(100);
  });
});
