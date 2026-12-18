import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { settings } from "../../../database/quills/schema/auth";
import { changelogEntries } from "../../../database/quills/schema/changelog";
import {
  helpCenterArticleFeedback,
  helpCenterArticles,
  helpCenterArticleTranslations,
  helpCenterCategories,
  helpCenterCategoryTranslations,
  helpCenterRedirectRules,
  helpCenterSearchQueries,
  kbArticleLinks,
  kbSearchSynonyms,
} from "../../../database/quills/schema/kb";
import { posts } from "../../../database/quills/schema/posts";
import {
  HC_LOCALE_CHROME,
  HC_SEARCH_QUERY_SEEDS,
  HC_SYNONYM_SEEDS,
} from "./support-ops-content";
import {
  buildFreshnessPatches,
  HC_LOCALE_LABELS,
  HC_LOCALES,
  type ArticleRef,
} from "./support-ops-help-data";

type PrincipalId = QuillsActor["principalId"];
type CategoryRef = {
  id: typeof helpCenterCategories.$inferSelect.id;
  name: string;
  description: string | null;
};

function parseJsonObject(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

async function enableHelpCenterLocales(db: Database) {
  const [row] = await db
    .select({ id: settings.id, text: settings.helpCenterConfig })
    .from(settings)
    .limit(1);
  if (!row) return;
  const next = {
    ...parseJsonObject(row.text),
    homepageTitle: "How can we help?",
    homepageDescription:
      "Guides, troubleshooting playbooks, and API documentation for Albus.",
    headerLinks: [
      { label: "Status", url: "/status" },
      { label: "Updates", url: "/updates" },
    ],
    locales: {
      default: "en",
      additional: [...HC_LOCALES],
      chrome: HC_LOCALE_CHROME,
    },
    autoTranslate: {
      enabled: true,
      protectedTerms: ["Albus", "SAML", "SSO", "Webhook", "API"],
    },
    seo: {
      metaDescription:
        "Guides, API references, and troubleshooting for Albus customers.",
      sitemapEnabled: true,
      structuredDataEnabled: true,
      indexable: true,
    },
  };
  await db
    .update(settings)
    .set({ helpCenterConfig: JSON.stringify(next) })
    .where(eq(settings.id, row.id));
}

async function seedTranslations(
  db: Database,
  categories: CategoryRef[],
  articles: ArticleRef[],
) {
  const catRows = categories.flatMap((cat) =>
    HC_LOCALES.map((loc) => ({
      categoryId: cat.id,
      locale: loc,
      name: `${HC_LOCALE_LABELS[loc].prefix} ${cat.name}`,
      description: cat.description
        ? `${HC_LOCALE_LABELS[loc].intro} (${cat.description})`
        : HC_LOCALE_LABELS[loc].intro,
    })),
  );
  const artRows = articles.flatMap((art, artIdx) =>
    HC_LOCALES.map((loc, locIdx) => ({
      articleId: art.id,
      locale: loc,
      title: `${HC_LOCALE_LABELS[loc].prefix} ${art.title}`,
      description: art.description ?? HC_LOCALE_LABELS[loc].intro,
      content: `${HC_LOCALE_LABELS[loc].intro}\n\n## ${art.title}\n\n${HC_LOCALE_LABELS[loc].steps}`,
      status:
        artIdx >= articles.length - 2 && locIdx === 2
          ? ("draft" as const)
          : ("published" as const),
    })),
  );
  if (catRows.length) {
    await db
      .insert(helpCenterCategoryTranslations)
      .values(catRows)
      .onConflictDoNothing();
  }
  if (artRows.length) {
    await db
      .insert(helpCenterArticleTranslations)
      .values(artRows)
      .onConflictDoNothing();
  }
  return {
    categoryTranslations: catRows.length,
    articleTranslations: artRows.length,
  };
}

async function seedSearchQueries(db: Database, articles: ArticleRef[]) {
  await db
    .insert(kbSearchSynonyms)
    .values(HC_SYNONYM_SEEDS)
    .onConflictDoNothing();
  if ((await db.$count(helpCenterSearchQueries)) > 0) return 0;
  const now = Date.now();
  const rows = HC_SEARCH_QUERY_SEEDS.flatMap((seed, sIdx) =>
    Array.from({ length: seed.total }, (_, idx) => {
      const clicked = idx < seed.clicks && articles.length > 0;
      const createdAt = new Date(
        now - ((sIdx * 17 + idx * 5 + 2) % 300) * 3_600_000,
      );
      return {
        query: seed.query,
        normalizedQuery: seed.query.trim().toLowerCase(),
        locale: seed.locale,
        resultsCount: seed.resultsCount,
        clickedArticleId: clicked ? articles[sIdx % articles.length]!.id : null,
        clickedAt: clicked ? new Date(createdAt.getTime() + 15_000) : null,
        createdAt,
      };
    }),
  );
  await db.insert(helpCenterSearchQueries).values(rows);
  return rows.length;
}

async function seedRedirectRules(
  db: Database,
  categories: CategoryRef[],
  articles: ArticleRef[],
) {
  const artRules = [
    ["/kb/getting-started-guide", articles[0]?.id],
    ["/docs/sso-configuration", articles[1]?.id],
    ["/help/webhooks-v1", articles[2]?.id],
  ] as const;
  const catRules = [
    ["/kb/onboarding", categories[0]?.id],
    ["/kb/billing-faq", categories[1]?.id],
  ] as const;
  const redirects: Array<typeof helpCenterRedirectRules.$inferInsert> = [
    ...artRules.flatMap(([path, id]) =>
      id ? [{ path, targetType: "article" as const, targetId: id }] : [],
    ),
    ...catRules.flatMap(([path, id]) =>
      id ? [{ path, targetType: "category" as const, targetId: id }] : [],
    ),
  ];
  if (redirects.length) {
    await db
      .insert(helpCenterRedirectRules)
      .values(redirects)
      .onConflictDoNothing();
  }
  return redirects.length;
}

async function seedArticleLinks(db: Database, articles: ArticleRef[]) {
  const [changelogRows, postRows] = await Promise.all([
    db.select({ id: changelogEntries.id }).from(changelogEntries).limit(1),
    db.select({ id: posts.id }).from(posts).limit(1),
  ]);
  const links: Array<typeof kbArticleLinks.$inferInsert> = [];
  if (articles[0] && changelogRows[0]) {
    links.push({
      articleId: articles[0].id,
      targetKind: "changelog",
      targetId: changelogRows[0].id,
    });
  }
  if (articles[1] && postRows[0]) {
    links.push({
      articleId: articles[1].id,
      targetKind: "post",
      targetId: postRows[0].id,
    });
  }
  if (articles[2]) {
    links.push({
      articleId: articles[2].id,
      targetKind: "url",
      targetId: "https://docs.albus.example/webhooks",
    });
  }
  if (links.length)
    await db.insert(kbArticleLinks).values(links).onConflictDoNothing();
  return links.length;
}

async function seedArticleFeedback(
  db: Database,
  articles: ArticleRef[],
  customerIds: PrincipalId[],
) {
  if (!articles[1] || customerIds.length < 4) return;
  await db
    .insert(helpCenterArticleFeedback)
    .values([
      {
        articleId: articles[1].id,
        principalId: customerIds[0]!,
        helpful: false,
        reason: "Header changed from X-Albus-Sig to X-Albus-Signature-256.",
      },
      {
        articleId: articles[1].id,
        principalId: customerIds[1]!,
        helpful: false,
        reason: "Needs a Node.js raw-body verification snippet.",
      },
      {
        articleId: articles[0]!.id,
        principalId: customerIds[2]!,
        helpful: true,
        reason: null,
      },
      {
        articleId: articles[0]!.id,
        principalId: customerIds[3]!,
        helpful: true,
        reason: null,
      },
    ])
    .onConflictDoNothing();
}

async function seedFreshnessAndFeedback(
  db: Database,
  actor: QuillsActor,
  articles: ArticleRef[],
  customerIds: PrincipalId[],
) {
  if (!articles.length) return { freshnessReviewed: 0, articleLinks: 0 };
  const now = Date.now();
  const patches = buildFreshnessPatches(actor, articles, now);
  await Promise.all(
    patches.map((p) =>
      db
        .update(helpCenterArticles)
        .set({ ...p.set, updatedAt: new Date(now) })
        .where(eq(helpCenterArticles.id, p.articleId)),
    ),
  );
  const articleLinks = await seedArticleLinks(db, articles);
  await seedArticleFeedback(db, articles, customerIds);
  return { freshnessReviewed: patches.length, articleLinks };
}

export async function seedHelpCenterDepth(
  db: Database,
  actor: QuillsActor,
  customerIds: PrincipalId[],
): Promise<Record<string, number>> {
  await enableHelpCenterLocales(db);
  const [categories, articles] = await Promise.all([
    db
      .select({
        id: helpCenterCategories.id,
        name: helpCenterCategories.name,
        description: helpCenterCategories.description,
      })
      .from(helpCenterCategories)
      .where(isNull(helpCenterCategories.deletedAt))
      .orderBy(asc(helpCenterCategories.position), asc(helpCenterCategories.id))
      .limit(20),
    db
      .select({
        id: helpCenterArticles.id,
        title: helpCenterArticles.title,
        description: helpCenterArticles.description,
      })
      .from(helpCenterArticles)
      .where(
        and(
          isNull(helpCenterArticles.deletedAt),
          isNotNull(helpCenterArticles.publishedAt),
        ),
      )
      .orderBy(asc(helpCenterArticles.createdAt), asc(helpCenterArticles.id))
      .limit(12),
  ]);
  const translations = await seedTranslations(db, categories, articles);
  const searchQueries = await seedSearchQueries(db, articles);
  const redirectRules = await seedRedirectRules(db, categories, articles);
  const freshness = await seedFreshnessAndFeedback(
    db,
    actor,
    articles,
    customerIds,
  );
  return {
    helpCenterLocales: HC_LOCALES.length,
    ...translations,
    searchSynonyms: HC_SYNONYM_SEEDS.length,
    searchQueries,
    redirectRules,
    ...freshness,
  };
}
