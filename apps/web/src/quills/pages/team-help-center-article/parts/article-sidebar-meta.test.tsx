import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { renderComponent } from "../../../test/render";
import { ArticleSidebarMeta } from "./article-sidebar-meta";

describe("ArticleSidebarMeta", () => {
  it("renders locale chips, public link, stats, and feedback reasons", () => {
    const onOpenLocale = vi.fn();
    renderComponent(
      <ArticleSidebarMeta
        article={getHelpCenterArticleFixture.ok({
          status: "published",
          viewCount: 12,
          helpfulCount: 4,
          notHelpfulCount: 1,
        })}
        translations={{
          translations: [],
          statuses: [{ locale: "fr", status: "untranslated", updatedAt: null }],
        }}
        aiDrafts={{}}
        feedbackReasons={[
          {
            id: "fb_1",
            reason: "Needs screenshots",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ]}
        publicUrl="https://docs.example.com/hc/en/articles/1-guide"
        onOpenLocale={onOpenLocale}
      />,
    );

    expect(screen.getByText("Needs screenshots")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /view on help center/i })
        .getAttribute("href"),
    ).toBe("https://docs.example.com/hc/en/articles/1-guide");
    fireEvent.click(screen.getByRole("button", { name: /french/i }));
    expect(onOpenLocale).toHaveBeenCalledWith("fr");
  });
});
