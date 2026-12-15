import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { ArticleMentionMenu } from "./article-mention-menu";

describe("ArticleMentionMenu", () => {
  it("filters out the current article and invokes onSelect", () => {
    const base = getHelpCenterArticleFixture.ok();
    const onSelect = vi.fn();
    const view = renderComponent(
      <ArticleMentionMenu
        query="sso"
        currentArticleId="a1"
        articles={[
          { ...base, id: "a1", title: "SSO overview" },
          { ...base, id: "a2", title: "Configure SSO" },
        ]}
        onSelect={onSelect}
      />,
    );
    expect(
      view.queryByRole("option", { name: /SSO overview/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(view.getByRole("option", { name: /Configure SSO/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a2" }),
    );
  });
});
