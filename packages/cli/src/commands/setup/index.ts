import { Effect, Option } from "effect";
import { Command, Flag } from "effect/cli";
import { listWorkspaces } from "../../api/endpoints.js";
import type { Workspace } from "../../api/schemas.js";
import { WorkspaceFlag } from "../../cli/global-flags.js";
import { type ScannedDoc, scanDocsDirectory } from "../../docs/scan-docs.js";
import { WorkspaceRequired } from "../../errors/errors.js";
import { withSpinner } from "../../output/spinner.js";
import { Session } from "../../services/session.js";
import { ApiLayer } from "../api-layer.js";
import { runSetupApply } from "./setup-apply.js";
import { runSetupPlan } from "./setup-plan.js";

export type {
  SetupArticlesSummary,
  SetupSummary,
  SetupWorkspaceInfo,
} from "./setup-types.js";

function matchWorkspace(
  workspaces: ReadonlyArray<Workspace>,
  query: string,
): Workspace | undefined {
  const lower = query.trim().toLowerCase();
  return (
    workspaces.find((ws) => ws.id === query.trim()) ??
    workspaces.find((ws) => ws.slug.toLowerCase() === lower) ??
    workspaces.find((ws) => ws.name.toLowerCase() === lower)
  );
}

const resolveSetupTarget = Effect.fn("setup.target")(function* (
  workspaces: ReadonlyArray<Workspace>,
  workspaceOpt: Option.Option<string> | undefined,
  sessionWorkspace: Option.Option<{ readonly id: string }>,
) {
  const flagWorkspace =
    workspaceOpt !== undefined
      ? workspaceOpt
      : Option.flatten(yield* Effect.serviceOption(WorkspaceFlag));
  const requested = Option.orElse(
    Option.filter(
      Option.map(flagWorkspace, (value) => value.trim()),
      (value) => value.length > 0,
    ),
    () => Option.map(sessionWorkspace, (ws) => ws.id),
  );

  if (Option.isSome(requested)) {
    const existing = matchWorkspace(workspaces, requested.value);
    return {
      existing,
      newWorkspaceName: existing ? undefined : requested.value,
    };
  }
  if (workspaces.length === 1 && workspaces[0]) {
    return { existing: workspaces[0], newWorkspaceName: undefined };
  }
  return yield* new WorkspaceRequired();
});

export const runSetup = Effect.fn("command.setup")(function* (options: {
  readonly workspace?: Option.Option<string>;
  readonly articlesFrom: Option.Option<string>;
  readonly plan: boolean;
  readonly dryRun: boolean;
  readonly publish: boolean;
  readonly enableWidget: boolean;
}) {
  const session = yield* Session;
  const docs: ReadonlyArray<ScannedDoc> = Option.isSome(options.articlesFrom)
    ? yield* Effect.fromResult(scanDocsDirectory(options.articlesFrom.value))
    : [];
  const workspaces = yield* withSpinner("Loading workspaces")(listWorkspaces());
  const { existing, newWorkspaceName } = yield* resolveSetupTarget(
    workspaces,
    options.workspace,
    session.workspace,
  );

  const shared = {
    apiUrl: session.apiUrl,
    existing,
    newWorkspaceName,
    workspaces,
    docs,
    publish: options.publish,
    enableWidget: options.enableWidget,
  };

  if (options.plan || options.dryRun) {
    return yield* runSetupPlan(shared);
  }
  yield* runSetupApply(shared);
});

export const setup = Command.make(
  "setup",
  {
    articlesFrom: Flag.String("articles-from").pipe(
      Flag.withDescription(
        "Optional local directory of Markdown/text files to import into the help center",
      ),
      Flag.optional,
    ),
    plan: Flag.Boolean("plan").pipe(
      Flag.withDescription("Preview setup steps without making any writes"),
      Flag.withDefault(false),
    ),
    dryRun: Flag.Boolean("dry-run").pipe(
      Flag.withDescription("Alias for --plan; makes zero write requests"),
      Flag.withDefault(false),
    ),
    publish: Flag.Boolean("publish").pipe(
      Flag.withDescription("Publish imported help center articles immediately"),
      Flag.withDefault(false),
    ),
    enableWidget: Flag.Boolean("enable-widget").pipe(
      Flag.withDescription("Enable the embeddable support widget"),
      Flag.withDefault(true),
    ),
  },
  (options) =>
    Effect.gen(function* () {
      const workspace = yield* WorkspaceFlag;
      return yield* runSetup({ ...options, workspace });
    }),
).pipe(
  Command.withDescription(
    "Provision or configure a workspace, modules, docs, and widget snippet",
  ),
  Command.provide(ApiLayer),
);
