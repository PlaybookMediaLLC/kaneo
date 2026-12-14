import { Effect, Option } from "effect";
import { Command, Flag } from "effect/cli";
import {
  getQuillsContext,
  getQuillsWidgetSettings,
} from "../../api/quills-api.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { Session } from "../../services/session.js";
import {
  buildWidgetSnippet,
  placementFromPosition,
  WIDGET_FORMATS,
  WIDGET_PLACEMENTS,
  type WidgetFormat,
  type WidgetPlacement,
  type WidgetSnippetResult,
} from "../../widget/snippet.js";
import { ApiLayer } from "../api-layer.js";

export type WidgetSnippetOutput = WidgetSnippetResult & {
  readonly workspaceId: string;
};

function renderWidgetSnippet(ui: Ui, result: WidgetSnippetOutput): string[] {
  const { theme } = ui;
  return [
    "",
    `  ${theme.strong("Widget snippet")} ${theme.muted(`(${result.format}, ${result.placement})`)}`,
    `  ${theme.muted("Workspace:")} ${result.workspaceSlug}`,
    "",
    ...result.snippet.split("\n").map((line) => `  ${line}`),
    "",
  ];
}

export const runWidgetSnippet = Effect.fn("command.widget.snippet")(
  function* (options: {
    readonly format: WidgetFormat;
    readonly placement: Option.Option<WidgetPlacement>;
  }) {
    const session = yield* Session;
    const workspaceId = yield* resolveWorkspaceId();
    const context = yield* withSpinner("Loading workspace context")(
      getQuillsContext(workspaceId),
    );

    let placement: WidgetPlacement;
    if (Option.isSome(options.placement)) {
      placement = options.placement.value;
    } else {
      const widgetSettings = yield* getQuillsWidgetSettings(workspaceId).pipe(
        Effect.option,
      );
      placement = Option.match(widgetSettings, {
        onNone: () => "right" as const,
        onSome: (settings) => placementFromPosition(settings.position),
      });
    }

    const built = buildWidgetSnippet({
      apiUrl: session.apiUrl,
      workspaceSlug: context.workspace.slug,
      format: options.format,
      placement,
    });

    const payload: WidgetSnippetOutput = redactDeep({
      workspaceId,
      ...built,
    });

    yield* emit(payload, renderWidgetSnippet);
  },
);

export const widgetSnippet = Command.make(
  "snippet",
  {
    format: Flag.Literals("format", WIDGET_FORMATS).pipe(
      Flag.withDescription("Snippet format: script, react, or npm"),
      Flag.withDefault("script" as const),
    ),
    placement: Flag.Literals("placement", WIDGET_PLACEMENTS).pipe(
      Flag.withDescription("Launcher placement: left or right"),
      Flag.optional,
    ),
  },
  (options) => runWidgetSnippet(options),
).pipe(
  Command.withDescription("Generate a verified embed snippet for the widget"),
  Command.provide(ApiLayer),
);
