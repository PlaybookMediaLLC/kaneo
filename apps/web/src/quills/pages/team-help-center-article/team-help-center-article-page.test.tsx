import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createHelpCenterArticleFixture } from "../../api/team/create-help-center-article.fixture";
import { getAssistantSettingsFixture } from "../../api/team/get-assistant-settings.fixture";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import { getHelpCenterSettingsFixture } from "../../api/team/get-help-center-settings.fixture";
import { listCustomDomainsFixture } from "../../api/team/list-custom-domains.fixture";
import { listHelpCenterArticleFeedbackReasonsFixture } from "../../api/team/list-help-center-article-feedback-reasons.fixture";
import { listHelpCenterArticleTranslationsFixture } from "../../api/team/list-help-center-article-translations.fixture";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { requestArticleTranslationFixture } from "../../api/team/request-article-translation.fixture";
import { updateHelpCenterArticleFixture } from "../../api/team/update-help-center-article.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeamHelpCenterArticlePage } from "./team-help-center-article-page";

function replyMount(
  api: ReturnType<typeof mockApi>,
  overrides: {
    article?: ReturnType<typeof getHelpCenterArticleFixture.ok>;
    translations?: ReturnType<
      typeof listHelpCenterArticleTranslationsFixture.ok
    >;
    domains?: ReturnType<typeof listCustomDomainsFixture.ok>;
    aiConfigured?: boolean;
  } = {},
) {
  api.reply(overrides.article ?? getHelpCenterArticleFixture.ok());
  api.reply(listHelpCenterCategoriesFixture.ok());
  api.reply(listHelpCenterArticlesFixture.ok());
  api.reply(
    overrides.translations ?? listHelpCenterArticleTranslationsFixture.ok(),
  );
  api.reply(listHelpCenterArticleFeedbackReasonsFixture.ok());
  api.reply(
    getHelpCenterSettingsFixture.ok({
      locales: { default: "en", additional: [], chrome: [] },
    }),
  );
  api.reply(overrides.domains ?? listCustomDomainsFixture.ok());
  api.reply(
    getAssistantSettingsFixture.ok({
      aiConfigured: overrides.aiConfigured ?? false,
    }),
  );
}

describe("TeamHelpCenterArticlePage", () => {
  describePageContract(meta, TeamHelpCenterArticlePage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        for (let i = 0; i < 8; i += 1) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        for (let i = 0; i < 8; i += 1) api.fail();
      },
    },
    ready: {
      prepare: () => {
        replyMount(mockApi());
      },
    },
    done: {
      prepare: () => {
        replyMount(mockApi());
      },
    },
  });

  it("publishes a draft article and surfaces custom domain public URL", async () => {
    const api = mockApi();
    const draft = getHelpCenterArticleFixture.ok({
      id: "article_1",
      urlId: 42,
      slug: "reset-password",
      title: "Reset password",
      status: "draft",
      content: "Open sign in.",
    });
    const published = {
      ...draft,
      status: "published" as const,
      publishedAt: "2026-01-05T00:00:00.000Z",
    };
    replyMount(api, {
      article: draft,
      domains: listCustomDomainsFixture.ok({
        entitled: true,
        domains: [
          {
            kind: "help_center",
            domain: "help.acme.test",
            active: true,
            verifiedAt: "2026-01-01T00:00:00.000Z",
            checkedAt: "2026-01-01T00:00:00.000Z",
            checkResult: "verified",
            record: {
              type: "TXT",
              name: "_kaneo.help.acme.test",
              value: "abc123",
            },
          },
        ],
      }),
    });
    api.reply(
      updateHelpCenterArticleFixture.ok({
        ...published,
        transition: "published",
      }),
    );
    // useUpdateHelpCenterArticle invalidates: listHelpCenterArticles, getHelpCenterArticle, listHelpCenterCategories
    api.reply(listHelpCenterArticlesFixture.ok({ articles: [published] }));
    api.reply(published);
    api.reply(listHelpCenterCategoriesFixture.ok());

    const view = renderPage(TeamHelpCenterArticlePage, meta, {
      params: { articleId: "article_1" },
    });
    const publishBtn = await view.findByRole("button", { name: /^publish$/i });
    fireEvent.click(publishBtn);
    await waitFor(() =>
      expect(api.calls("updateQuillsHelpCenterArticle")).toHaveLength(1),
    );
    const links = await view.findAllByRole("link", {
      name: /view on help center/i,
    });
    expect(links[0]).toHaveAttribute(
      "href",
      "https://help.acme.test/hc/en/articles/42-reset-password",
    );
  });

  it("creates a new article from /help-center/new", async () => {
    const api = mockApi();
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(getHelpCenterSettingsFixture.ok());
    api.reply(listCustomDomainsFixture.ok());
    api.reply(getAssistantSettingsFixture.ok({ aiConfigured: false }));
    api.reply(
      createHelpCenterArticleFixture.ok({
        id: "article_created",
        title: "Quick start",
        content: "Step 1",
      }),
    );
    // useCreateHelpCenterArticle invalidates listHelpCenterArticles + listHelpCenterCategories
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(listHelpCenterCategoriesFixture.ok());

    const view = renderPage(TeamHelpCenterArticlePage, meta, {
      params: { articleId: "new" },
    });
    const titleInput = await view.findByLabelText(/article title/i);
    fireEvent.change(titleInput, { target: { value: "Quick start" } });
    fireEvent.click(view.getByRole("button", { name: /markdown/i }));
    fireEvent.change(view.getByLabelText(/article body/i), {
      target: { value: "Step 1" },
    });
    fireEvent.click(view.getByRole("button", { name: /save draft/i }));
    await waitFor(() =>
      expect(api.calls("createQuillsHelpCenterArticle")).toHaveLength(1),
    );
  });

  it("requests AI translation when AI is configured on the Translations tab", async () => {
    const api = mockApi();
    replyMount(api, {
      article: getHelpCenterArticleFixture.ok({
        id: "article_1",
        title: "Setup SSO",
        status: "published",
      }),
      translations: listHelpCenterArticleTranslationsFixture.ok({
        translations: [],
        statuses: [{ locale: "fr", status: "untranslated", updatedAt: null }],
      }),
      aiConfigured: true,
    });
    api.reply(requestArticleTranslationFixture.ok({ requested: true }));
    api.reply(
      listHelpCenterArticleTranslationsFixture.ok({
        translations: [],
        statuses: [{ locale: "fr", status: "untranslated", updatedAt: null }],
      }),
    );

    const view = renderPage(TeamHelpCenterArticlePage, meta, {
      params: { articleId: "article_1" },
      search: { tab: "translations", locale: "fr" },
    });
    const aiBtn = await view.findByRole("button", {
      name: /translate with ai/i,
    });
    fireEvent.click(aiBtn);
    await waitFor(() =>
      expect(api.calls("requestQuillsArticleTranslation")).toHaveLength(1),
    );
  });

  it("surfaces 403 refusal without losing editor state", async () => {
    const api = mockApi();
    replyMount(api, {
      article: getHelpCenterArticleFixture.ok({
        id: "article_1",
        title: "Protected article",
        status: "draft",
      }),
    });
    const denied = updateHelpCenterArticleFixture.problem(403);
    api.reply(denied.body, denied.status);

    const view = renderPage(TeamHelpCenterArticlePage, meta, {
      params: { articleId: "article_1" },
    });
    fireEvent.click(await view.findByRole("button", { name: /^publish$/i }));
    expect(await view.findByRole("alert")).toBeInTheDocument();
  });

  it("hides edit, publish, delete, and AI controls in viewer mode without calling manage_settings endpoints", async () => {
    const api = mockApi();
    api.reply(
      getHelpCenterArticleFixture.ok({
        title: "Read only guide",
        status: "published",
      }),
    );
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok());
    api.reply(listHelpCenterArticleTranslationsFixture.ok());
    api.reply(listHelpCenterArticleFeedbackReasonsFixture.ok());
    api.reply(getHelpCenterSettingsFixture.ok());
    const view = renderPage(TeamHelpCenterArticlePage, meta, {
      params: { articleId: "article_1" },
      permissions: {
        read: true,
        create: false,
        update: false,
        delete: false,
        manageSettings: false,
      },
    });
    expect(
      await view.findByDisplayValue("Read only guide"),
    ).toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /save draft/i }),
    ).not.toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /delete article/i }),
    ).not.toBeInTheDocument();
    expect(api.calls("listQuillsCustomDomains")).toHaveLength(0);
    expect(api.calls("getQuillsAssistantSettings")).toHaveLength(0);
  });
});
