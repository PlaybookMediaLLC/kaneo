import { Effect } from "effect";
import { deriveWorkspaceSlug } from "../../admin/workspace-slug.js";
import {
  getQuillsContext,
  listAllHelpCenterArticles,
  listAllHelpCenterCategories,
  updateQuillsLabs,
  updateQuillsWidgetSettings,
} from "../../api/quills-api.js";
import type { Workspace } from "../../api/schemas.js";
import {
  createOrganization,
  isWorkspaceSlugFree,
} from "../../api/workspace-admin.js";
import type { ScannedDoc } from "../../docs/scan-docs.js";
import { InvalidArgument } from "../../errors/errors.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import { buildWidgetSnippet } from "../../widget/snippet.js";
import { applyHelpCenterImport } from "../docs/import.js";
import {
  renderSetup,
  type SetupArticlesSummary,
  type SetupSummary,
} from "./setup-types.js";

const SLUG_ATTEMPTS = 5;

const chooseFreeSlug = Effect.fnUntraced(function* (
  name: string,
  takenSlugs: ReadonlyArray<string>,
) {
  const taken = [...takenSlugs];
  for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
    const candidate = deriveWorkspaceSlug(name, taken);
    const free = yield* isWorkspaceSlugFree(candidate);
    if (free) return candidate;
    taken.push(candidate);
  }
  return yield* new InvalidArgument({
    message: `Could not find a free slug for workspace "${name}".`,
  });
});

const resolveOrCreateWorkspace = Effect.fn("setup.apply.workspace")(function* (
  existing: Workspace | undefined,
  newWorkspaceName: string | undefined,
  workspaces: ReadonlyArray<Workspace>,
  actions: string[],
) {
  if (existing) {
    actions.push(`Selected existing workspace ${existing.name}`);
    return { workspaceId: existing.id, workspaceStatus: "existing" as const };
  }
  const targetName = newWorkspaceName!;
  const freeSlug = yield* withSpinner(`Resolving slug for ${targetName}`)(
    chooseFreeSlug(
      targetName,
      workspaces.map((ws) => ws.slug),
    ),
  );
  const created = yield* withSpinner(`Creating workspace ${targetName}`)(
    createOrganization({ name: targetName, slug: freeSlug }),
  );
  actions.push(`Created workspace ${created.name} (${created.slug})`);
  return { workspaceId: created.id, workspaceStatus: "created" as const };
});

const importSetupArticles = Effect.fn("setup.apply.articles")(function* (
  workspaceId: string,
  docs: ReadonlyArray<ScannedDoc>,
  publish: boolean,
  actions: string[],
) {
  const [existingCategories, existingArticles] = yield* withSpinner(
    "Loading help center catalog",
  )(
    Effect.all(
      [
        listAllHelpCenterCategories(workspaceId),
        listAllHelpCenterArticles(workspaceId),
      ],
      { concurrency: 2 },
    ),
  );
  const applied = yield* withSpinner("Importing help center articles")(
    applyHelpCenterImport({
      workspaceId,
      docs,
      existingCategories,
      existingArticles,
      publish,
    }),
  );
  actions.push(
    `Imported articles (${applied.create.length} created, ${applied.update.length} updated, ${applied.skip.length} skipped)`,
  );
  return {
    create: applied.create,
    update: applied.update,
    skip: applied.skip,
    categoriesToCreate: applied.plan.categoriesToCreate,
    categoriesCreated: applied.categoriesCreated,
  } satisfies SetupArticlesSummary;
});

const EMPTY_APPLIED_ARTICLES: SetupArticlesSummary = {
  create: [],
  update: [],
  skip: [],
  categoriesToCreate: [],
  categoriesCreated: 0,
};

const configureWorkspaceModules = Effect.fn("setup.apply.modules")(function* (
  workspaceId: string,
  enableWidget: boolean,
  actions: string[],
) {
  const context = yield* withSpinner("Initializing workspace context")(
    getQuillsContext(workspaceId),
  );
  actions.push(`Initialized context for ${context.workspace.slug}`);

  yield* withSpinner("Enabling help center, inbox, and AI modules")(
    updateQuillsLabs(workspaceId, {
      helpCenter: true,
      supportInbox: true,
      ai: true,
    }),
  );
  actions.push("Enabled modules: helpCenter, supportInbox, ai");

  if (enableWidget) {
    yield* withSpinner("Enabling support widget")(
      updateQuillsWidgetSettings(workspaceId, { enabled: true }),
    );
    actions.push("Enabled support widget");
  }
  return context;
});

export const runSetupApply = Effect.fn("setup.apply")(function* (options: {
  readonly apiUrl: string;
  readonly existing: Workspace | undefined;
  readonly newWorkspaceName: string | undefined;
  readonly workspaces: ReadonlyArray<Workspace>;
  readonly docs: ReadonlyArray<ScannedDoc>;
  readonly publish: boolean;
  readonly enableWidget: boolean;
}) {
  const actions: string[] = [];
  const { workspaceId, workspaceStatus } = yield* resolveOrCreateWorkspace(
    options.existing,
    options.newWorkspaceName,
    options.workspaces,
    actions,
  );
  const context = yield* configureWorkspaceModules(
    workspaceId,
    options.enableWidget,
    actions,
  );

  const articlesSummary: SetupArticlesSummary =
    options.docs.length > 0
      ? yield* importSetupArticles(
          workspaceId,
          options.docs,
          options.publish,
          actions,
        )
      : EMPTY_APPLIED_ARTICLES;

  const widgetSnippet = buildWidgetSnippet({
    apiUrl: options.apiUrl,
    workspaceSlug: context.workspace.slug,
    format: "script",
    placement: "right",
  });

  const summary: SetupSummary = redactDeep({
    mode: "apply",
    workspace: {
      id: workspaceId,
      name: context.workspace.name,
      slug: context.workspace.slug,
      status: workspaceStatus,
    },
    actions,
    articles: articlesSummary,
    widgetSnippet,
  });

  yield* emit(summary, renderSetup);
});
