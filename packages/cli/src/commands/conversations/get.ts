import { Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";
import {
  type ConversationMessage,
  type ConversationTranscript,
  getConversation,
  getConversationTranscript,
  listConversationMessages,
} from "../../api/quills-api.js";
import { emit } from "../../output/emit.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

export type ConversationGetResult = {
  readonly conversation: Readonly<Record<string, unknown>>;
  readonly messages?: ReadonlyArray<ConversationMessage>;
  readonly transcript?: ConversationTranscript;
};

function strField(
  record: Readonly<Record<string, unknown>>,
  key: string,
): string {
  const value = record[key];
  return typeof value === "string" && value.length > 0 ? value : "-";
}

function renderConversationGet(
  ui: Ui,
  result: ConversationGetResult,
): string[] {
  const { theme } = ui;
  const c = result.conversation;
  const lines = [
    "",
    `  ${theme.strong(strField(c, "subject"))} ${theme.muted(`(${strField(c, "id")})`)}`,
    `  ${theme.muted("Status:")} ${strField(c, "status")}  ${theme.muted("Channel:")} ${strField(c, "channel")}  ${theme.muted("Priority:")} ${strField(c, "priority")}`,
  ];

  if (result.messages) {
    lines.push("", `  ${theme.strong(`Messages (${result.messages.length})`)}`);
    for (const msg of result.messages) {
      const tag = msg.isInternal ? theme.warning(" [internal]") : "";
      const author = msg.authorName ?? msg.senderType;
      lines.push(`    ${theme.strong(author)}${tag}: ${msg.content}`);
    }
  }

  if (result.transcript) {
    lines.push(
      "",
      `  ${theme.strong(`Transcript (${result.transcript.filename})`)}`,
      ...result.transcript.content.split("\n").map((line) => `    ${line}`),
    );
  }

  lines.push("");
  return lines;
}

export const runConversationsGet = Effect.fn("command.conversations.get")(
  function* (options: {
    readonly id: string;
    readonly messages: boolean;
    readonly includeInternal: boolean;
    readonly transcript: boolean;
  }) {
    const workspaceId = yield* resolveWorkspaceId();
    const fetchMessages = options.messages || options.includeInternal;

    const conversation = yield* withSpinner("Loading conversation")(
      getConversation(workspaceId, options.id),
    );

    const [messagesPage, transcript] = yield* Effect.all(
      [
        fetchMessages
          ? withSpinner("Loading messages")(
              listConversationMessages(workspaceId, options.id, {
                includeInternal: options.includeInternal ? "true" : "false",
              }),
            )
          : Effect.succeed(undefined),
        options.transcript
          ? withSpinner("Loading transcript")(
              getConversationTranscript(workspaceId, options.id),
            )
          : Effect.succeed(undefined),
      ],
      { concurrency: 2 },
    );

    const payload: ConversationGetResult = redactDeep({
      conversation,
      ...(messagesPage ? { messages: messagesPage.items } : {}),
      ...(transcript ? { transcript } : {}),
    });

    yield* emit(payload, renderConversationGet);
  },
);

export const conversationsGet = Command.make(
  "get",
  {
    id: Argument.String("id").pipe(Argument.withDescription("Conversation ID")),
    messages: Flag.Boolean("messages").pipe(
      Flag.withDescription("Include conversation messages"),
      Flag.withDefault(false),
    ),
    includeInternal: Flag.Boolean("include-internal").pipe(
      Flag.withDescription("Include internal notes when fetching messages"),
      Flag.withDefault(false),
    ),
    transcript: Flag.Boolean("transcript").pipe(
      Flag.withDescription("Include exported Markdown transcript"),
      Flag.withDefault(false),
    ),
  },
  (options) => runConversationsGet(options),
).pipe(
  Command.withDescription(
    "Get a support conversation, optionally with messages or transcript",
  ),
  Command.provide(ApiLayer),
);
