import { Effect } from "effect";
import {
  createHelpCenterArticle,
  createHelpCenterCategory,
  type HelpCenterArticleSummary,
  type HelpCenterCategory,
  listAllHelpCenterArticles,
  listAllHelpCenterCategories,
  updateHelpCenterArticle,
} from "../../api/quills-api.js";
import type { ScannedDoc } from "../../docs/scan-docs.js";
import { emit } from "../../output/emit.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import {
  type DocsImportSummary,
  type HelpCenterImportAction,
  type HelpCenterPlan,
  renderDocsSummary,
  renderItemLines,
} from "./import-types.js";

function recordMissingCategory(
  doc: ScannedDoc,
  categoryBySlug: ReadonlyMap<string, HelpCenterCategory>,
  categoryByName: ReadonlyMap<string, HelpCenterCategory>,
  missingCategories: Map<string, { name: string; slug: string }>,
): void {
  if (!doc.categorySlug || !doc.categoryName) return;
  const slugKey = doc.categorySlug.toLowerCase();
  const nameKey = doc.categoryName.toLowerCase();
  if (
    !categoryBySlug.has(slugKey) &&
    !categoryByName.has(nameKey) &&
    !missingCategories.has(slugKey)
  ) {
    missingCategories.set(slugKey, {
      name: doc.categoryName,
      slug: doc.categorySlug,
    });
  }
}

function buildHelpCenterAction(
  doc: ScannedDoc,
  existing: HelpCenterArticleSummary | undefined,
  publish: boolean,
): HelpCenterImportAction {
  if (!doc.content) {
    return {
      action: "skip",
      slug: doc.slug,
      title: doc.title,
      relativePath: doc.relativePath,
      categorySlug: doc.categorySlug,
      reason: "empty content",
    };
  }
  const shouldPublish = publish || doc.published === true;
  if (existing) {
    return {
      action: "update",
      slug: doc.slug,
      title: doc.title,
      relativePath: doc.relativePath,
      categorySlug: doc.categorySlug,
      articleId: existing.id,
      published: shouldPublish,
    };
  }
  return {
    action: "create",
    slug: doc.slug,
    title: doc.title,
    relativePath: doc.relativePath,
    categorySlug: doc.categorySlug,
    published: shouldPublish,
  };
}

export function planHelpCenterImport(
  docs: ReadonlyArray<ScannedDoc>,
  existingCategories: ReadonlyArray<HelpCenterCategory>,
  existingArticles: ReadonlyArray<HelpCenterArticleSummary>,
  publish: boolean,
): HelpCenterPlan {
  const categoryBySlug = new Map(
    existingCategories.map((cat) => [cat.slug.toLowerCase(), cat]),
  );
  const categoryByName = new Map(
    existingCategories.map((cat) => [cat.name.toLowerCase(), cat]),
  );
  const articleBySlug = new Map(
    existingArticles.map((art) => [art.slug.toLowerCase(), art]),
  );

  const missingCategories = new Map<string, { name: string; slug: string }>();
  const create: HelpCenterImportAction[] = [];
  const update: HelpCenterImportAction[] = [];
  const skip: HelpCenterImportAction[] = [];
  const items: HelpCenterImportAction[] = [];

  for (const doc of docs) {
    if (doc.content) {
      recordMissingCategory(
        doc,
        categoryBySlug,
        categoryByName,
        missingCategories,
      );
    }
    const item = buildHelpCenterAction(
      doc,
      articleBySlug.get(doc.slug.toLowerCase()),
      publish,
    );
    items.push(item);
    if (item.action === "skip") skip.push(item);
    else if (item.action === "update") update.push(item);
    else create.push(item);
  }

  return {
    categoriesToCreate: [...missingCategories.values()],
    create,
    update,
    skip,
    items,
  };
}

const ensureHelpCenterCategories = Effect.fn("docs.import.ensureCategories")(
  function* (
    workspaceId: string,
    existingCategories: ReadonlyArray<HelpCenterCategory>,
    categoriesToCreate: ReadonlyArray<{
      readonly name: string;
      readonly slug: string;
    }>,
  ) {
    const categoryIds = new Map<string, string>();
    for (const cat of existingCategories) {
      categoryIds.set(cat.slug.toLowerCase(), cat.id);
      categoryIds.set(cat.name.toLowerCase(), cat.id);
    }
    let categoriesCreated = 0;
    for (const cat of categoriesToCreate) {
      const created = yield* createHelpCenterCategory(workspaceId, {
        name: cat.name,
        slug: cat.slug,
        isPublic: true,
      });
      categoryIds.set(created.slug.toLowerCase(), created.id);
      categoryIds.set(created.name.toLowerCase(), created.id);
      categoriesCreated += 1;
    }
    return { categoryIds, categoriesCreated };
  },
);

const applyHelpCenterItem = Effect.fn("docs.import.applyArticle")(function* (
  workspaceId: string,
  item: HelpCenterImportAction,
  doc: ScannedDoc,
  categoryIds: ReadonlyMap<string, string>,
  publish: boolean,
) {
  const categoryId =
    (doc.categorySlug
      ? categoryIds.get(doc.categorySlug.toLowerCase())
      : undefined) ??
    (doc.categoryName
      ? categoryIds.get(doc.categoryName.toLowerCase())
      : undefined);
  const shouldPublish = publish || doc.published === true;

  if (item.action === "create") {
    const created = yield* createHelpCenterArticle(workspaceId, {
      title: doc.title,
      content: doc.content,
      slug: doc.slug,
      description: doc.description,
      ...(categoryId ? { categoryId } : {}),
    });
    if (shouldPublish) {
      yield* updateHelpCenterArticle(workspaceId, created.id, {
        published: true,
      });
    }
    return {
      ...item,
      articleId: created.id,
      published: shouldPublish,
    } satisfies HelpCenterImportAction;
  }

  if (item.action === "update" && item.articleId) {
    const updated = yield* updateHelpCenterArticle(
      workspaceId,
      item.articleId,
      {
        title: doc.title,
        content: doc.content,
        description: doc.description,
        ...(categoryId ? { categoryId } : {}),
        ...(shouldPublish ? { published: true } : {}),
      },
    );
    return {
      ...item,
      articleId: updated.id,
      published: shouldPublish,
    } satisfies HelpCenterImportAction;
  }

  return undefined;
});

export const applyHelpCenterImport = Effect.fn("docs.import.applyHelpCenter")(
  function* (options: {
    readonly workspaceId: string;
    readonly docs: ReadonlyArray<ScannedDoc>;
    readonly existingCategories: ReadonlyArray<HelpCenterCategory>;
    readonly existingArticles: ReadonlyArray<HelpCenterArticleSummary>;
    readonly publish: boolean;
  }) {
    const plan = planHelpCenterImport(
      options.docs,
      options.existingCategories,
      options.existingArticles,
      options.publish,
    );
    const { categoryIds, categoriesCreated } =
      yield* ensureHelpCenterCategories(
        options.workspaceId,
        options.existingCategories,
        plan.categoriesToCreate,
      );

    const docsByPath = new Map(
      options.docs.map((doc) => [doc.relativePath, doc]),
    );
    const appliedCreate: HelpCenterImportAction[] = [];
    const appliedUpdate: HelpCenterImportAction[] = [];
    const appliedItems: HelpCenterImportAction[] = [];

    for (const item of plan.items) {
      if (item.action === "skip") {
        appliedItems.push(item);
        continue;
      }
      const applied = yield* applyHelpCenterItem(
        options.workspaceId,
        item,
        docsByPath.get(item.relativePath)!,
        categoryIds,
        options.publish,
      );
      if (!applied) continue;
      if (applied.action === "create") appliedCreate.push(applied);
      else if (applied.action === "update") appliedUpdate.push(applied);
      appliedItems.push(applied);
    }

    return {
      plan,
      categoriesCreated,
      create: appliedCreate,
      update: appliedUpdate,
      skip: plan.skip,
      items: appliedItems,
    };
  },
);

const emitHelpCenterResult = Effect.fn("docs.import.emitHelpCenter")(function* (
  ndjson: boolean,
  summary: Extract<DocsImportSummary, { readonly target: "help-center" }>,
) {
  if (ndjson) {
    return yield* emitNdjson(summary.items, renderItemLines, true);
  }
  yield* emit(redactDeep(summary), renderDocsSummary);
});

const loadHelpCenterCatalog = Effect.fn("docs.import.loadCatalog")(function* (
  workspaceId: string,
) {
  return yield* withSpinner("Loading help center catalog")(
    Effect.all(
      [
        listAllHelpCenterCategories(workspaceId),
        listAllHelpCenterArticles(workspaceId),
      ],
      { concurrency: 2 },
    ),
  );
});

export const runHelpCenterImport = Effect.fn("docs.import.helpCenter")(
  function* (options: {
    readonly workspaceId: string;
    readonly dir: string;
    readonly docs: ReadonlyArray<ScannedDoc>;
    readonly publish: boolean;
    readonly dryRun: boolean;
    readonly ndjson: boolean;
  }) {
    const [existingCategories, existingArticles] = yield* loadHelpCenterCatalog(
      options.workspaceId,
    );

    if (options.dryRun) {
      const plan = planHelpCenterImport(
        options.docs,
        existingCategories,
        existingArticles,
        options.publish,
      );
      return yield* emitHelpCenterResult(options.ndjson, {
        mode: "dry-run",
        target: "help-center",
        workspaceId: options.workspaceId,
        dir: options.dir,
        categoriesToCreate: plan.categoriesToCreate,
        categoriesCreated: 0,
        create: plan.create,
        update: plan.update,
        skip: plan.skip,
        items: plan.items,
      });
    }

    const applied = yield* withSpinner("Importing help center articles")(
      applyHelpCenterImport({
        workspaceId: options.workspaceId,
        docs: options.docs,
        existingCategories,
        existingArticles,
        publish: options.publish,
      }),
    );

    yield* emitHelpCenterResult(options.ndjson, {
      mode: "apply",
      target: "help-center",
      workspaceId: options.workspaceId,
      dir: options.dir,
      categoriesToCreate: applied.plan.categoriesToCreate,
      categoriesCreated: applied.categoriesCreated,
      create: applied.create,
      update: applied.update,
      skip: applied.skip,
      items: applied.items,
    });
  },
);
