import { Effect, Option } from "effect";
import { Command, Flag } from "effect/cli";
import {
  type AssistantGuidanceRule,
  listAssistantGuidanceRules,
} from "../../api/quills-api.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { renderTable } from "../../render/table.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

const GUIDANCE_AGENTS = ["agent", "copilot"] as const;
export type GuidanceAgent = (typeof GUIDANCE_AGENTS)[number];

function renderGuidanceList(
  ui: Ui,
  items: ReadonlyArray<AssistantGuidanceRule>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No guidance rules configured.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        {
          header: "NAME",
          cell: (r) => [{ text: r.name, style: ui.theme.strong }],
        },
        { header: "AGENT", cell: (r) => [{ text: r.agent }] },
        {
          header: "STATE",
          cell: (r) => [
            {
              text: r.enabled ? "enabled" : "disabled",
              style: r.enabled ? ui.theme.success : ui.theme.muted,
            },
          ],
        },
        {
          header: "INSTRUCTION",
          cell: (r) => [{ text: r.instruction }],
          flex: true,
        },
      ],
      { width: ui.caps.columns, indent: 2, header: true },
    ),
    "",
  ];
}

export const runAiGuidanceList = Effect.fn("command.ai.guidance.list")(
  function* (options: {
    readonly agent: Option.Option<GuidanceAgent>;
    readonly ndjson: boolean;
  }) {
    const workspaceId = yield* resolveWorkspaceId();
    const agent = Option.getOrUndefined(options.agent);
    const { items } = yield* withSpinner("Loading guidance rules")(
      listAssistantGuidanceRules(workspaceId, agent ? { agent } : undefined),
    );
    yield* emitNdjson(items, renderGuidanceList, options.ndjson);
  },
);

const guidanceList = Command.make(
  "list",
  {
    agent: Flag.Literals("agent", GUIDANCE_AGENTS).pipe(
      Flag.withDescription("Filter rules by assistant: agent or copilot"),
      Flag.optional,
    ),
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiGuidanceList(options),
).pipe(
  Command.withDescription("List assistant guidance rules"),
  Command.provide(ApiLayer),
);

export const aiGuidance = Command.make("guidance").pipe(
  Command.withDescription("Inspect assistant guidance rules"),
  Command.withSubcommands([guidanceList]),
);
