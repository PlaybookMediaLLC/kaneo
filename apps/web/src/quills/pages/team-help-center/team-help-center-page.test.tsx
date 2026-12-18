import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createHelpCenterCategoryFixture } from "../../api/team/create-help-center-category.fixture";
import { deleteHelpCenterRedirectRuleFixture } from "../../api/team/delete-help-center-redirect-rule.fixture";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import { getHelpCenterCategoryFixture } from "../../api/team/get-help-center-category.fixture";
import { getHelpCenterSettingsFixture } from "../../api/team/get-help-center-settings.fixture";
import { listCustomDomainsFixture } from "../../api/team/list-custom-domains.fixture";
import { listHelpCenterArticlesFixture } from "../../api/team/list-help-center-articles.fixture";
import { listHelpCenterCategoriesFixture } from "../../api/team/list-help-center-categories.fixture";
import { listHelpCenterRedirectRulesFixture } from "../../api/team/list-help-center-redirect-rules.fixture";
import { restoreHelpCenterArticleFixture } from "../../api/team/restore-help-center-article.fixture";
import { updateHelpCenterArticleFixture } from "../../api/team/update-help-center-article.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { TeamHelpCenterPage } from "./team-help-center-page";

function replyMount(
  api: ReturnType<typeof mockApi>,
  overrides: {
    categories?: ReturnType<typeof listHelpCenterCategoriesFixture.ok>;
    articles?: ReturnType<typeof listHelpCenterArticlesFixture.ok>;
    domains?: ReturnType<typeof listCustomDomainsFixture.ok>;
  } = {},
) {
  api.reply(overrides.categories ?? listHelpCenterCategoriesFixture.ok());
  api.reply(overrides.articles ?? listHelpCenterArticlesFixture.ok());
  api.reply(getHelpCenterSettingsFixture.ok());
  api.reply(overrides.domains ?? listCustomDomainsFixture.ok());
}

describe("TeamHelpCenterPage", () => {
  describePageContract(meta, TeamHelpCenterPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        api.fail();
        api.fail();
        api.fail();
        api.fail();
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

  it("lets an admin create a category from the sidebar", async () => {
    const api = mockApi();
    replyMount(api);
    api.reply(createHelpCenterCategoryFixture.ok({ name: "Security" }));
    api.reply(listHelpCenterCategoriesFixture.ok());

    const view = renderPage(TeamHelpCenterPage, meta);
    const addButton = await view.findByRole("button", {
      name: /new category/i,
    });
    fireEvent.click(addButton);
    const nameInput = await view.findByLabelText(/name/i);
    fireEvent.change(nameInput, { target: { value: "Security" } });
    fireEvent.click(view.getByRole("button", { name: /save category/i }));
    await waitFor(() =>
      expect(api.calls("createQuillsHelpCenterCategory")).toHaveLength(1),
    );
  });

  it("restores a deleted article from Trash", async () => {
    const api = mockApi();
    const deleted = getHelpCenterArticleFixture.ok({
      id: "art_deleted",
      title: "Old billing guide",
      deletedAt: "2026-01-12T00:00:00.000Z",
    });
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterCategoriesFixture.ok({ categories: [] }));
    api.reply(listHelpCenterArticlesFixture.ok({ articles: [deleted] }));
    api.reply(getHelpCenterSettingsFixture.ok());
    api.reply(listCustomDomainsFixture.ok());
    api.reply(restoreHelpCenterArticleFixture.ok({ id: "art_deleted" }));
    // useRestoreHelpCenterArticle invalidates listHelpCenterArticles, then listHelpCenterCategories (live + deleted)
    api.reply(listHelpCenterArticlesFixture.ok({ articles: [] }));
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterCategoriesFixture.ok({ categories: [] }));

    const view = renderPage(TeamHelpCenterPage, meta, {
      search: { deleted: true },
    });
    const restoreBtn = await view.findByRole("button", {
      name: /restore.*old billing guide/i,
    });
    fireEvent.click(restoreBtn);
    await waitFor(() =>
      expect(api.calls("restoreQuillsHelpCenterArticle")).toHaveLength(1),
    );
  });

  it("bulk publishes selected draft articles", async () => {
    const api = mockApi();
    const draft = getHelpCenterArticleFixture.ok({
      id: "art_draft_1",
      title: "Draft guide",
      status: "draft",
    });
    replyMount(api, {
      articles: listHelpCenterArticlesFixture.ok({ articles: [draft] }),
    });
    api.reply(
      updateHelpCenterArticleFixture.ok({
        ...draft,
        status: "published",
        publishedAt: "2026-01-10T00:00:00.000Z",
        transition: "published",
      }),
    );
    api.reply(
      listHelpCenterArticlesFixture.ok({
        articles: [{ ...draft, status: "published" }],
      }),
    );
    api.reply(listHelpCenterCategoriesFixture.ok());

    const view = renderPage(TeamHelpCenterPage, meta);
    const checkbox = await view.findByRole("checkbox", {
      name: /select draft guide/i,
    });
    fireEvent.click(checkbox);
    const publishBtn = await view.findByRole("button", { name: /^publish$/i });
    fireEvent.click(publishBtn);
    await waitFor(() =>
      expect(api.calls("updateQuillsHelpCenterArticle")).toHaveLength(1),
    );
  });

  it("surfaces a 403 refusal alert without crashing when bulk publish is rejected", async () => {
    const api = mockApi();
    const draft = getHelpCenterArticleFixture.ok({
      id: "art_403",
      title: "Protected draft",
      status: "draft",
    });
    replyMount(api, {
      articles: listHelpCenterArticlesFixture.ok({ articles: [draft] }),
    });
    const denied = updateHelpCenterArticleFixture.problem(403);
    api.reply(denied.body, denied.status);

    const view = renderPage(TeamHelpCenterPage, meta);
    fireEvent.click(
      await view.findByRole("checkbox", { name: /select protected draft/i }),
    );
    fireEvent.click(await view.findByRole("button", { name: /^publish$/i }));
    expect(await view.findByRole("alert")).toBeInTheDocument();
  });

  it("deletes a redirect rule from the Redirects panel after confirmation", async () => {
    const api = mockApi();
    const cat = {
      ...getHelpCenterCategoryFixture.ok({
        id: "cat_1",
        name: "Account",
        isPublic: true,
      }),
      articleCount: 1,
      publishedArticleCount: 1,
      recursiveArticleCount: 1,
      recursivePublishedArticleCount: 1,
    };
    const published = getHelpCenterArticleFixture.ok({
      id: "art_pub",
      urlId: 9,
      slug: "sso",
      title: "SSO guide",
      status: "published",
    });
    // RedirectRulesPanel mounts inside TeamHelpCenterPage when tab=redirects; its query runs first (child effect before parent)
    api.reply(
      listHelpCenterRedirectRulesFixture.ok({
        rules: [
          {
            id: "rule_1",
            path: "/old/sso",
            targetType: "article",
            targetId: "art_pub",
            targetLabel: "SSO guide",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        nextOffset: null,
      }),
    );
    api.reply(listHelpCenterArticlesFixture.ok({ articles: [published] }));
    replyMount(api, {
      categories: listHelpCenterCategoriesFixture.ok({ categories: [cat] }),
      articles: listHelpCenterArticlesFixture.ok({ articles: [published] }),
    });
    api.reply(deleteHelpCenterRedirectRuleFixture.ok());
    api.reply(
      listHelpCenterRedirectRulesFixture.ok({ rules: [], nextOffset: null }),
    );

    const view = renderPage(TeamHelpCenterPage, meta, {
      search: { tab: "redirects" },
    });
    expect(await view.findByText("/old/sso")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /delete.*\/old\/sso/i }));
    fireEvent.click(await view.findByRole("button", { name: /^delete$/i }));
    await waitFor(() =>
      expect(api.calls("deleteQuillsHelpCenterRedirectRule")).toHaveLength(1),
    );
  });

  it("hides all edit, create, and manage controls in viewer mode without calling manage_settings endpoints", async () => {
    const api = mockApi();
    const article = getHelpCenterArticleFixture.ok({
      title: "Getting started",
    });
    api.reply(listHelpCenterCategoriesFixture.ok());
    api.reply(listHelpCenterArticlesFixture.ok({ articles: [article] }));
    api.reply(getHelpCenterSettingsFixture.ok());
    const view = renderPage(TeamHelpCenterPage, meta, {
      permissions: {
        read: true,
        create: false,
        update: false,
        delete: false,
        manageSettings: false,
      },
    });
    expect(
      await view.findByRole("link", { name: "Getting started" }),
    ).toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /new article/i }),
    ).not.toBeInTheDocument();
    expect(
      view.queryByRole("button", { name: /new category/i }),
    ).not.toBeInTheDocument();
    expect(view.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(api.calls("listQuillsCustomDomains")).toHaveLength(0);
  });
});
