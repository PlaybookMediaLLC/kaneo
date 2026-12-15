import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../../api/team/get-help-center-article.fixture";
import { listHelpCenterArticleTranslationsFixture } from "../../../api/team/list-help-center-article-translations.fixture";
import { TeamRuntimeProvider } from "../../../team/runtime";
import { renderComponent } from "../../../test/render";
import { ArticleTranslationsPanel } from "./article-translations-panel";

const runtimeValue = {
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

describe("ArticleTranslationsPanel", () => {
  it("shows link to Settings > Languages when no additional locales are enabled", () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={runtimeValue}>
        <ArticleTranslationsPanel
          workspaceId="workspace_test_1"
          article={getHelpCenterArticleFixture.ok()}
          translations={listHelpCenterArticleTranslationsFixture.ok({
            translations: [],
            statuses: [],
          })}
          aiConfigured={false}
          aiDrafts={{}}
          pendingLocales={new Set()}
          canUpdate
          canDelete
          onAiRequested={vi.fn()}
          onManualSaved={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(
      view.getByRole("link", { name: /manage languages/i }),
    ).toBeInTheDocument();
  });

  it("renders locale tabs and side-by-side editor when locales are enabled", () => {
    const view = renderComponent(
      <TeamRuntimeProvider value={runtimeValue}>
        <ArticleTranslationsPanel
          workspaceId="workspace_test_1"
          article={getHelpCenterArticleFixture.ok({ title: "Setup SSO" })}
          translations={listHelpCenterArticleTranslationsFixture.ok({
            translations: [],
            statuses: [
              { locale: "fr", status: "untranslated", updatedAt: null },
            ],
          })}
          aiConfigured
          aiDrafts={{}}
          pendingLocales={new Set()}
          canUpdate
          canDelete
          onAiRequested={vi.fn()}
          onManualSaved={vi.fn()}
        />
      </TeamRuntimeProvider>,
    );
    expect(view.getByRole("tab", { name: /french/i })).toBeInTheDocument();
    expect(view.getByText("Setup SSO")).toBeInTheDocument();
  });
});
