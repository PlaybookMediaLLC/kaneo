import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterSettingsFixture } from "../../../api/team/get-help-center-settings.fixture";
import { listHelpCenterArticleTranslationsFixture } from "../../../api/team/list-help-center-article-translations.fixture";
import { listHelpCenterArticlesFixture } from "../../../api/team/list-help-center-articles.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { mockApi } from "../../../test/mock-api";
import { renderComponent } from "../../../test/render";

const teamValue = {
  workspaceId: "workspace_test_1",
  viewer: { kind: "user" as const, id: "user_test_1" },
  permissions: {
    read: true,
    create: true,
    update: true,
    delete: true,
    manageSettings: true,
    viewRevenue: true,
  },
};

import { HcTranslationsTab } from "./hc-translations-tab";

describe("HcTranslationsTab", () => {
  it("loads articles, locales, and translations", async () => {
    const api = mockApi();
    const baseSettings = getHelpCenterSettingsFixture.ok();
    api.reply(
      listHelpCenterArticlesFixture.ok({
        articles: [
          {
            id: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
            urlId: 1,
            slug: "reset-password",
            title: "Reset password",
            description: null,
            status: "published",
            publishedAt: "2026-11-18T14:32:05.000Z",
            position: 0,
            segmentIds: [],
            viewCount: 10,
            helpfulCount: 2,
            notHelpfulCount: 0,
            category: {
              id: "kb_category_01jd3k8m2q5r7t9v1w3x5y7z9a",
              urlId: 1,
              slug: "account",
              name: "Account",
            },
            author: null,
            createdAt: "2026-11-18T14:32:05.000Z",
            updatedAt: "2026-11-18T14:32:05.000Z",
            deletedAt: null,
          },
        ],
      }),
    );
    api.reply(
      getHelpCenterSettingsFixture.ok({
        locales: {
          ...baseSettings.locales,
          additional: ["fr"],
        },
      }),
    );
    api.reply(listHelpCenterArticleTranslationsFixture.ok());
    const view = renderComponent(
      <TeamRuntimeProvider value={teamValue}>
        <HcTranslationsTab workspaceId="workspace_test_1" />
      </TeamRuntimeProvider>,
    );
    expect(
      await view.findByRole("button", { name: /Auto-translate with AI/i }),
    ).toBeInTheDocument();
  });
});
