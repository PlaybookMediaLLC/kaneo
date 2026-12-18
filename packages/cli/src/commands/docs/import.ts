import { Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";
import { scanDocsDirectory } from "../../docs/scan-docs.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";
import {
  applyHelpCenterImport,
  planHelpCenterImport,
  runHelpCenterImport,
} from "./import-help-center.js";
import { runKnowledgeImport } from "./import-knowledge.js";
import { DOCS_TARGETS, type DocsTarget } from "./import-types.js";

export { applyHelpCenterImport, planHelpCenterImport };
export {
  DOCS_TARGETS,
  type DocsImportSummary,
  type DocsTarget,
  type HelpCenterImportAction,
  type HelpCenterPlan,
  type KnowledgeImportItem,
} from "./import-types.js";

export const runDocsImport = Effect.fn("command.docs.import")(
  function* (options: {
    readonly dir: string;
    readonly target: DocsTarget;
    readonly publish: boolean;
    readonly dryRun: boolean;
    readonly ndjson: boolean;
  }) {
    const docs = yield* Effect.fromResult(scanDocsDirectory(options.dir));
    const workspaceId = yield* resolveWorkspaceId();

    if (options.target === "knowledge") {
      return yield* runKnowledgeImport({
        workspaceId,
        dir: options.dir,
        docs,
        dryRun: options.dryRun,
        ndjson: options.ndjson,
      });
    }

    yield* runHelpCenterImport({
      workspaceId,
      dir: options.dir,
      docs,
      publish: options.publish,
      dryRun: options.dryRun,
      ndjson: options.ndjson,
    });
  },
);

export const docsImport = Command.make(
  "import",
  {
    dir: Argument.String("dir").pipe(
      Argument.withDescription("Local folder containing Markdown or text docs"),
    ),
    target: Flag.Literals("target", DOCS_TARGETS).pipe(
      Flag.withDescription("Import target: help-center or knowledge"),
      Flag.withDefault("help-center" as const),
    ),
    publish: Flag.Boolean("publish").pipe(
      Flag.withDescription("Publish imported help center articles immediately"),
      Flag.withDefault(false),
    ),
    dryRun: Flag.Boolean("dry-run").pipe(
      Flag.withDescription("Preview actions without writing to the server"),
      Flag.withDefault(false),
    ),
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runDocsImport(options),
).pipe(
  Command.withDescription(
    "Import local Markdown or text documentation into the help center or AI knowledge base",
  ),
  Command.provide(ApiLayer),
);
