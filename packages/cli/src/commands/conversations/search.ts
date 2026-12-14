import { Effect, Option } from "effect";
import { Command, Flag } from "effect/cli";
import {
  type ConversationItem,
  listConversations,
  searchWorkspace,
  type WorkspaceSearchResult,
} from "../../api/quills-api.js";
import { InvalidArgument } from "../../errors/errors.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { renderTable } from "../../render/table.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

const CONVERSATION_STATUSES = ["open", "snoozed", "closed"] as const;
const CONVERSATION_CHANNELS = [
  "messenger",
  "email",
  "github",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;
const CONVERSATION_PRIORITIES = [
  "none",
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
export type ConversationChannel = (typeof CONVERSATION_CHANNELS)[number];
export type ConversationPriority = (typeof CONVERSATION_PRIORITIES)[number];

function renderConversations(
  ui: Ui,
  items: ReadonlyArray<ConversationItem>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No conversations matched.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        { header: "ID", cell: (c) => [{ text: c.id, style: ui.theme.muted }] },
        { header: "STATUS", cell: (c) => [{ text: c.status }] },
        { header: "CHANNEL", cell: (c) => [{ text: c.channel }] },
        { header: "PRIORITY", cell: (c) => [{ text: c.priority }] },
        {
          header: "SUBJECT",
          cell: (c) => [
            {
              text:
                c.subject ??
                c.lastMessagePreview ??
                c.visitorName ??
                "(no subject)",
              style: ui.theme.strong,
            },
          ],
          flex: true,
        },
      ],
      { width: ui.caps.columns, indent: 2, header: true },
    ),
    "",
  ];
}

function renderRankedResults(
  ui: Ui,
  items: ReadonlyArray<WorkspaceSearchResult>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No ranked conversation matches.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        { header: "ID", cell: (r) => [{ text: r.id, style: ui.theme.muted }] },
        {
          header: "SCORE",
          cell: (r) => [{ text: r.score.toFixed(2) }],
          align: "right",
        },
        {
          header: "TITLE",
          cell: (r) => [
            { text: r.title || "(untitled)", style: ui.theme.strong },
          ],
          flex: true,
        },
        {
          header: "EXCERPT",
          cell: (r) => [{ text: r.excerpt ?? "", style: ui.theme.muted }],
          flex: true,
          optional: true,
        },
      ],
      { width: ui.caps.columns, indent: 2, header: true },
    ),
    "",
  ];
}

export const runConversationsSearch = Effect.fn("command.conversations.search")(
  function* (options: {
    readonly query: Option.Option<string>;
    readonly status: Option.Option<ConversationStatus>;
    readonly channel: Option.Option<ConversationChannel>;
    readonly priority: Option.Option<ConversationPriority>;
    readonly limit: Option.Option<number>;
    readonly ranked: boolean;
    readonly ndjson: boolean;
  }) {
    const workspaceId = yield* resolveWorkspaceId();
    const limit = Option.getOrUndefined(options.limit);
    if (limit !== undefined && (limit < 1 || limit > 100)) {
      return yield* new InvalidArgument({
        message: "The --limit flag must be between 1 and 100.",
      });
    }

    const searchText = Option.getOrUndefined(options.query)?.trim();

    if (options.ranked) {
      if (!searchText || searchText.length < 2) {
        return yield* new InvalidArgument({
          message: "Ranked search requires --query with at least 2 characters.",
        });
      }
      const response = yield* withSpinner("Searching conversations")(
        searchWorkspace(workspaceId, {
          kind: "conversation",
          q: searchText,
          limit: limit !== undefined ? Math.min(limit, 50) : undefined,
        }),
      );
      return yield* emitNdjson(
        response.results,
        renderRankedResults,
        options.ndjson,
      );
    }

    const response = yield* withSpinner("Loading conversations")(
      listConversations(workspaceId, {
        search: searchText || undefined,
        status: Option.getOrUndefined(options.status),
        channel: Option.getOrUndefined(options.channel),
        priority: Option.getOrUndefined(options.priority),
        limit,
      }),
    );

    yield* emitNdjson(response.items, renderConversations, options.ndjson);
  },
);

export const conversationsSearch = Command.make(
  "search",
  {
    query: Flag.String("query").pipe(
      Flag.withAlias("q"),
      Flag.withDescription("Filter conversations by text"),
      Flag.optional,
    ),
    status: Flag.Literals("status", CONVERSATION_STATUSES).pipe(
      Flag.withDescription("Filter by status: open, snoozed, or closed"),
      Flag.optional,
    ),
    channel: Flag.Literals("channel", CONVERSATION_CHANNELS).pipe(
      Flag.withDescription(
        `Filter by channel: ${CONVERSATION_CHANNELS.join(", ")}`,
      ),
      Flag.optional,
    ),
    priority: Flag.Literals("priority", CONVERSATION_PRIORITIES).pipe(
      Flag.withDescription(
        "Filter by priority: none, low, medium, high, urgent",
      ),
      Flag.optional,
    ),
    limit: Flag.Int("limit").pipe(
      Flag.withAlias("L"),
      Flag.withDescription("Maximum number of conversations to return (1-100)"),
      Flag.optional,
    ),
    ranked: Flag.Boolean("ranked").pipe(
      Flag.withDescription("Use ranked full-text workspace search"),
      Flag.withDefault(false),
    ),
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runConversationsSearch(options),
).pipe(
  Command.withDescription("Search and filter support conversations"),
  Command.provide(ApiLayer),
);
