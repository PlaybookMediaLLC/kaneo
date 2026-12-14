import { Effect } from "effect";
import { deriveWorkspaceSlug } from "../../admin/workspace-slug.js";
import {
  getQuillsContext,
  getQuillsSettings,
  listAllHelpCenterArticles,
  listAllHelpCenterCategories,
  type QuillsModules,
} from "../../api/quills-api.js";
import type { Workspace } from "../../api/schemas.js";
import type { ScannedDoc } from "../../docs/scan-docs.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import { buildWidgetSnippet } from "../../widget/snippet.js";
import { type HelpCenterPlan, planHelpCenterImport } from "../docs/import.js";
import {
  renderSetup,
  type SetupArticlesSummary,
  type SetupSummary,
  type SetupWorkspaceInfo,
} from "./setup-types.js";

const EMPTY_ARTICLES: SetupArticlesSummary = {
  create: [],
  update: [],
  skip: [],
  categoriesToCreate: [],
};

function collectModulesToEnable(modules: QuillsModules): string[] {
  const toEnable: string[] = [];
  if (!modules.helpCenter) toEnable.push("helpCenter");
  if (!modules.supportInbox) toEnable.push("supportInbox");
  if (!modules.ai) toEnable.push("ai");
  return toEnable;
}

function appendArticlePlanActions(
  actions: string[],
  articlePlan: HelpCenterPlan,
  includeUpdates: boolean,
): SetupArticlesSummary {
  if (articlePlan.categoriesToCreate.length > 0) {
    actions.push(
      `Create ${articlePlan.categoriesToCreate.length} help center categories`,
    );
  }
  if (articlePlan.create.length > 0) {
    actions.push(`Create ${articlePlan.create.length} help center articles`);
  }
  if (includeUpdates && articlePlan.update.length > 0) {
    actions.push(`Update ${articlePlan.update.length} help center articles`);
  }
  return {
    create: articlePlan.create,
    update: articlePlan.update,
    skip: articlePlan.skip,
    categoriesToCreate: articlePlan.categoriesToCreate,
  };
}

const planExistingWorkspaceSetup = Effect.fn("setup.plan.existing")(function* (
  existing: Workspace,
  docs: ReadonlyArray<ScannedDoc>,
  publish: boolean,
  enableWidget: boolean,
) {
  const actions: string[] = [];
  const [context, settings] = yield* withSpinner(`Inspecting ${existing.name}`)(
    Effect.all(
      [getQuillsContext(existing.id), getQuillsSettings(existing.id)],
      { concurrency: 2 },
    ),
  );
  const workspaceInfo: SetupWorkspaceInfo = {
    id: existing.id,
    name: context.workspace.name,
    slug: context.workspace.slug,
    status: "existing",
  };
  actions.push(
    `Use workspace ${context.workspace.name} (${context.workspace.slug})`,
  );

  const toEnable = collectModulesToEnable(settings.modules);
  if (toEnable.length > 0) {
    actions.push(`Enable modules: ${toEnable.join(", ")}`);
  }
  if (enableWidget) {
    actions.push("Enable support widget");
  }

  if (docs.length === 0) {
    return { workspaceInfo, actions, articlesSummary: EMPTY_ARTICLES };
  }

  const [existingCategories, existingArticles] = yield* withSpinner(
    "Comparing local articles with help center",
  )(
    Effect.all(
      [
        listAllHelpCenterCategories(existing.id),
        listAllHelpCenterArticles(existing.id),
      ],
      { concurrency: 2 },
    ),
  );
  const articlePlan = planHelpCenterImport(
    docs,
    existingCategories,
    existingArticles,
    publish,
  );
  const articlesSummary = appendArticlePlanActions(actions, articlePlan, true);
  return { workspaceInfo, actions, articlesSummary };
});

function planNewWorkspaceSetup(
  targetName: string,
  workspaces: ReadonlyArray<Workspace>,
  docs: ReadonlyArray<ScannedDoc>,
  publish: boolean,
  enableWidget: boolean,
) {
  const actions: string[] = [];
  const plannedSlug = deriveWorkspaceSlug(
    targetName,
    workspaces.map((ws) => ws.slug),
  );
  const workspaceInfo: SetupWorkspaceInfo = {
    id: null,
    name: targetName,
    slug: plannedSlug,
    status: "create",
  };
  actions.push(`Create workspace ${targetName} (${plannedSlug})`);
  actions.push("Initialize workspace context");
  actions.push("Enable modules: helpCenter, supportInbox, ai");
  if (enableWidget) {
    actions.push("Enable support widget");
  }

  const articlesSummary =
    docs.length > 0
      ? appendArticlePlanActions(
          actions,
          planHelpCenterImport(docs, [], [], publish),
          false,
        )
      : EMPTY_ARTICLES;
  return { workspaceInfo, actions, articlesSummary };
}

export const runSetupPlan = Effect.fn("setup.plan")(function* (options: {
  readonly apiUrl: string;
  readonly existing: Workspace | undefined;
  readonly newWorkspaceName: string | undefined;
  readonly workspaces: ReadonlyArray<Workspace>;
  readonly docs: ReadonlyArray<ScannedDoc>;
  readonly publish: boolean;
  readonly enableWidget: boolean;
}) {
  const planned = options.existing
    ? yield* planExistingWorkspaceSetup(
        options.existing,
        options.docs,
        options.publish,
        options.enableWidget,
      )
    : planNewWorkspaceSetup(
        options.newWorkspaceName!,
        options.workspaces,
        options.docs,
        options.publish,
        options.enableWidget,
      );

  const widgetSnippet = buildWidgetSnippet({
    apiUrl: options.apiUrl,
    workspaceSlug: planned.workspaceInfo.slug,
    format: "script",
    placement: "right",
  });

  const summary: SetupSummary = redactDeep({
    mode: "plan",
    workspace: planned.workspaceInfo,
    actions: planned.actions,
    articles: planned.articlesSummary,
    widgetSnippet,
  });
  yield* emit(summary, renderSetup);
});
