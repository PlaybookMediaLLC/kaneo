import { Effect } from "effect";
import { Command, Flag } from "effect/cli";
import {
  type AssistantConnector,
  listAssistantConnectors,
} from "../../api/quills-api.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { renderTable } from "../../render/table.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

function renderConnectorsList(
  ui: Ui,
  items: ReadonlyArray<AssistantConnector>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No MCP connectors configured.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        {
          header: "NAME",
          cell: (c) => [{ text: c.name, style: ui.theme.strong }],
        },
        {
          header: "SLUG",
          cell: (c) => [{ text: c.slug, style: ui.theme.muted }],
        },
        {
          header: "STATUS",
          cell: (c) => [
            {
              text: c.status,
              style:
                c.status === "connected"
                  ? ui.theme.success
                  : c.status === "error"
                    ? ui.theme.danger
                    : ui.theme.muted,
            },
          ],
        },
        { header: "AUTH", cell: (c) => [{ text: c.authMode }] },
        {
          header: "TOOLS",
          cell: (c) => [{ text: String(c.toolCount) }],
          align: "right",
        },
        {
          header: "URL",
          cell: (c) => [{ text: c.url }],
          flex: true,
          optional: true,
        },
      ],
      { width: ui.caps.columns, indent: 2, header: true },
    ),
    "",
  ];
}

export const runAiConnectorsList = Effect.fn("command.ai.connectors.list")(
  function* (options: { readonly ndjson: boolean }) {
    const workspaceId = yield* resolveWorkspaceId();
    const { items } = yield* withSpinner("Loading assistant connectors")(
      listAssistantConnectors(workspaceId),
    );
    yield* emitNdjson(items, renderConnectorsList, options.ndjson);
  },
);

const connectorsList = Command.make(
  "list",
  {
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiConnectorsList(options),
).pipe(
  Command.withDescription("List remote MCP connectors for the assistant"),
  Command.provide(ApiLayer),
);

export const aiConnectors = Command.make("connectors").pipe(
  Command.withDescription("Inspect assistant MCP connectors"),
  Command.withSubcommands([connectorsList]),
);
