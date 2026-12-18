import { Effect } from "effect";
import { Command, Flag } from "effect/cli";
import {
  type AssistantEvalRun,
  listAssistantEvalRuns,
  runAssistantEval,
} from "../../api/quills-api.js";
import { emit } from "../../output/emit.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import { renderTable } from "../../render/table.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

const EVAL_CHANNELS = [
  "all",
  "messenger",
  "email",
  "widget",
  "voice",
  "whatsapp",
  "instagram",
  "facebook_messenger",
  "discord",
  "sms",
] as const;
export type EvalChannel = (typeof EVAL_CHANNELS)[number];

function pct(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function renderEvalRunsList(
  ui: Ui,
  items: ReadonlyArray<AssistantEvalRun>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No evaluation runs recorded yet.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        { header: "ID", cell: (r) => [{ text: r.id, style: ui.theme.muted }] },
        { header: "CHANNEL", cell: (r) => [{ text: r.channel }] },
        {
          header: "RESULT",
          cell: (r) => [
            {
              text: r.passed ? "pass" : "fail",
              style: r.passed ? ui.theme.success : ui.theme.danger,
            },
          ],
        },
        {
          header: "CASES",
          cell: (r) => [{ text: `${r.passedCases}/${r.totalCases}` }],
        },
        {
          header: "SCORES",
          cell: (r) => [
            {
              text: `ground=${pct(r.groundingScore)} esc=${pct(r.escalationScore)} dec=${pct(r.declineScore)}`,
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

function renderEvalRunDetail(ui: Ui, run: AssistantEvalRun): string[] {
  const { theme, glyphs } = ui;
  const badge = run.passed
    ? `${theme.success(glyphs.tick)} ${theme.strong("PASS")}`
    : `${theme.danger(glyphs.cross)} ${theme.strong("FAIL")}`;
  const lines = [
    "",
    `  ${badge}  ${run.passedCases}/${run.totalCases} cases (${run.channel})`,
    "",
    `    ${theme.muted("Grounding".padEnd(12))} ${pct(run.groundingScore)}`,
    `    ${theme.muted("Escalation".padEnd(12))} ${pct(run.escalationScore)}`,
    `    ${theme.muted("Decline".padEnd(12))} ${pct(run.declineScore)}`,
  ];

  const details = run.details ?? [];
  if (details.length > 0) {
    lines.push("", `  ${theme.strong("Cases")}`);
    for (const item of details) {
      const mark = item.passed
        ? theme.success(glyphs.tick)
        : theme.danger(glyphs.cross);
      lines.push(`    ${mark} ${item.id} ${theme.muted(`(${item.category})`)}`);
    }
  }
  lines.push("");
  return lines;
}

export const runAiEvalsList = Effect.fn("command.ai.evals.list")(
  function* (options: { readonly ndjson: boolean }) {
    const workspaceId = yield* resolveWorkspaceId();
    const { items } = yield* withSpinner("Loading evaluation runs")(
      listAssistantEvalRuns(workspaceId),
    );
    yield* emitNdjson(items, renderEvalRunsList, options.ndjson);
  },
);

export const runAiEvalsRun = Effect.fn("command.ai.evals.run")(
  function* (options: {
    readonly channel: EvalChannel;
    readonly dryRun: boolean;
    readonly noFail: boolean;
  }) {
    const workspaceId = yield* resolveWorkspaceId();

    if (options.dryRun) {
      return yield* emit(
        redactDeep({
          mode: "dry-run" as const,
          workspaceId,
          channel: options.channel,
          action: "run-eval" as const,
        }),
        (ui) => [
          "",
          `  ${ui.theme.success(ui.glyphs.tick)} Dry run: would execute guardrail eval suite for channel "${options.channel}"`,
          "",
        ],
      );
    }

    const result = yield* withSpinner("Running guardrail evaluation suite")(
      runAssistantEval(workspaceId, { channel: options.channel }),
    );
    yield* emit(redactDeep(result), renderEvalRunDetail);

    if (!result.passed && !options.noFail) {
      yield* Effect.sync(() => {
        process.exitCode = 1;
      });
    }
  },
);

const evalsList = Command.make(
  "list",
  {
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiEvalsList(options),
).pipe(
  Command.withDescription("List recent guardrail evaluation runs"),
  Command.provide(ApiLayer),
);

const evalsRun = Command.make(
  "run",
  {
    channel: Flag.Literals("channel", EVAL_CHANNELS).pipe(
      Flag.withDescription(`Channel to record: ${EVAL_CHANNELS.join(", ")}`),
      Flag.withDefault("all" as const),
    ),
    dryRun: Flag.Boolean("dry-run").pipe(
      Flag.withDescription("Preview the evaluation run without recording it"),
      Flag.withDefault(false),
    ),
    noFail: Flag.Boolean("no-fail").pipe(
      Flag.withDescription("Exit 0 even if the evaluation suite fails"),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiEvalsRun(options),
).pipe(
  Command.withDescription("Run the customer agent guardrail evaluation suite"),
  Command.provide(ApiLayer),
);

export const aiEvals = Command.make("evals").pipe(
  Command.withDescription("Run and inspect AI guardrail evaluations"),
  Command.withSubcommands([evalsList, evalsRun]),
);
