import { Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";
import {
  type ParsedSkillInput,
  readSkillFile,
} from "../../ai/parse-skill-file.js";
import {
  type AssistantSkill,
  createAssistantSkill,
  listAssistantSkills,
  updateAssistantSkill,
} from "../../api/quills-api.js";
import { Conflict, NotFound } from "../../errors/errors.js";
import { emit } from "../../output/emit.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import { renderTable } from "../../render/table.js";
import type { Ui } from "../../render/ui.js";
import { resolveWorkspaceId } from "../../services/selection.js";
import { ApiLayer } from "../api-layer.js";

function formatAssignments(skill: AssistantSkill): string {
  const parts: string[] = [];
  if (skill.assignments.agent) parts.push("agent");
  if (skill.assignments.copilot) parts.push("copilot");
  return parts.length > 0 ? parts.join(",") : "none";
}

function renderSkillList(
  ui: Ui,
  items: ReadonlyArray<AssistantSkill>,
): string[] {
  if (items.length === 0) {
    return ["", `  ${ui.theme.muted("No skills configured.")}`, ""];
  }
  return [
    "",
    ...renderTable(
      ui,
      items,
      [
        {
          header: "NAME",
          cell: (s) => [{ text: s.name, style: ui.theme.strong }],
        },
        {
          header: "ID",
          cell: (s) => [{ text: s.id, style: ui.theme.muted }],
          optional: true,
        },
        { header: "AGENTS", cell: (s) => [{ text: formatAssignments(s) }] },
        {
          header: "STATE",
          cell: (s) => [
            {
              text: s.enabled ? "enabled" : "disabled",
              style: s.enabled ? ui.theme.success : ui.theme.muted,
            },
          ],
        },
        {
          header: "WHEN TO USE",
          cell: (s) => [{ text: s.whenToUse }],
          flex: true,
        },
      ],
      { width: ui.caps.columns, indent: 2, header: true },
    ),
    "",
  ];
}

function renderSkillDetail(ui: Ui, skill: AssistantSkill): string[] {
  const { theme } = ui;
  return [
    "",
    `  ${theme.strong(skill.name)} ${theme.muted(`(${skill.id})`)}`,
    `  ${theme.muted("State:")} ${skill.enabled ? theme.success("enabled") : theme.muted("disabled")}`,
    `  ${theme.muted("Agents:")} ${formatAssignments(skill)}`,
    `  ${theme.muted("When to use:")} ${skill.whenToUse}`,
    `  ${theme.muted("Allowed tools:")} ${skill.allowedTools.length > 0 ? skill.allowedTools.join(", ") : "unrestricted"}`,
    "",
    ...skill.instructions.split("\n").map((line) => `  ${line}`),
    "",
  ];
}

export const runAiSkillsList = Effect.fn("command.ai.skills.list")(
  function* (options: { readonly ndjson: boolean }) {
    const workspaceId = yield* resolveWorkspaceId();
    const { items } = yield* withSpinner("Loading assistant skills")(
      listAssistantSkills(workspaceId),
    );
    yield* emitNdjson(items, renderSkillList, options.ndjson);
  },
);

export const runAiSkillsGet = Effect.fn("command.ai.skills.get")(
  function* (options: { readonly idOrName: string }) {
    const workspaceId = yield* resolveWorkspaceId();
    const { items } = yield* withSpinner("Loading assistant skills")(
      listAssistantSkills(workspaceId),
    );
    const query = options.idOrName.trim();
    const lower = query.toLowerCase();
    const match =
      items.find((skill) => skill.id === query) ??
      items.find((skill) => skill.name.toLowerCase() === lower);
    if (!match) {
      return yield* new NotFound({
        message: `Skill "${options.idOrName}" was not found.`,
      });
    }
    yield* emit(redactDeep(match), renderSkillDetail);
  },
);

const emitSkillUploadDryRun = Effect.fn("command.ai.skills.upload.dryRun")(
  function* (
    parsed: ParsedSkillInput,
    existing: AssistantSkill | undefined,
    update: boolean,
  ) {
    if (existing && !update) {
      return yield* emit(
        redactDeep({
          mode: "dry-run" as const,
          action: "conflict" as const,
          existingId: existing.id,
          skill: parsed,
        }),
        (ui) => [
          "",
          `  ${ui.theme.warning(ui.glyphs.warning)} Skill "${parsed.name}" already exists (${existing.id}). Pass --update to update it.`,
          "",
        ],
      );
    }
    const action = existing ? ("update" as const) : ("create" as const);
    return yield* emit(
      redactDeep({
        mode: "dry-run" as const,
        action,
        ...(existing ? { id: existing.id } : {}),
        skill: parsed,
      }),
      (ui) => [
        "",
        `  ${ui.theme.success(ui.glyphs.tick)} Dry run: would ${action} skill "${parsed.name}"`,
        "",
      ],
    );
  },
);

const applySkillUpload = Effect.fn("command.ai.skills.upload.apply")(function* (
  workspaceId: string,
  parsed: ParsedSkillInput,
  existing: AssistantSkill | undefined,
) {
  if (existing) {
    const updated = yield* withSpinner(`Updating skill ${parsed.name}`)(
      updateAssistantSkill(workspaceId, existing.id, parsed),
    );
    return yield* emit(
      redactDeep({ action: "updated" as const, skill: updated }),
      (ui, result) => [
        "",
        `  ${ui.theme.success(ui.glyphs.tick)} Updated skill ${ui.theme.strong(result.skill.name)} ${ui.theme.muted(`(${result.skill.id})`)}`,
        "",
      ],
    );
  }
  const created = yield* withSpinner(`Creating skill ${parsed.name}`)(
    createAssistantSkill(workspaceId, parsed),
  );
  yield* emit(
    redactDeep({ action: "created" as const, skill: created }),
    (ui, result) => [
      "",
      `  ${ui.theme.success(ui.glyphs.tick)} Created skill ${ui.theme.strong(result.skill.name)} ${ui.theme.muted(`(${result.skill.id})`)}`,
      "",
    ],
  );
});

export const runAiSkillsUpload = Effect.fn("command.ai.skills.upload")(
  function* (options: {
    readonly file: string;
    readonly update: boolean;
    readonly dryRun: boolean;
  }) {
    const parsed = yield* Effect.fromResult(readSkillFile(options.file));
    const workspaceId = yield* resolveWorkspaceId();
    const { items } = yield* withSpinner("Checking existing skills")(
      listAssistantSkills(workspaceId),
    );
    const existing = items.find(
      (item) => item.name.toLowerCase() === parsed.name.toLowerCase(),
    );

    if (options.dryRun) {
      return yield* emitSkillUploadDryRun(parsed, existing, options.update);
    }
    if (existing && !options.update) {
      return yield* new Conflict({
        message: `Skill "${parsed.name}" already exists (${existing.id}). Pass --update to update it.`,
      });
    }
    yield* applySkillUpload(workspaceId, parsed, existing);
  },
);

const skillsList = Command.make(
  "list",
  {
    ndjson: Flag.Boolean("ndjson").pipe(
      Flag.withDescription("Stream one JSON object per line"),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiSkillsList(options),
).pipe(
  Command.withDescription("List assistant skills in the workspace"),
  Command.provide(ApiLayer),
);

const skillsGet = Command.make(
  "get",
  {
    idOrName: Argument.String("id-or-name").pipe(
      Argument.withDescription("Skill ID or case-insensitive skill name"),
    ),
  },
  (options) => runAiSkillsGet(options),
).pipe(
  Command.withDescription("Get one assistant skill by ID or name"),
  Command.provide(ApiLayer),
);

const skillsUpload = Command.make(
  "upload",
  {
    file: Argument.String("file").pipe(
      Argument.withDescription(
        "Path to a JSON or YAML-frontmatter Markdown skill file",
      ),
    ),
    update: Flag.Boolean("update").pipe(
      Flag.withDescription("Update an existing skill with the same name"),
      Flag.withDefault(false),
    ),
    dryRun: Flag.Boolean("dry-run").pipe(
      Flag.withDescription(
        "Validate and preview without writing to the server",
      ),
      Flag.withDefault(false),
    ),
  },
  (options) => runAiSkillsUpload(options),
).pipe(
  Command.withDescription("Create or update an assistant skill from a file"),
  Command.provide(ApiLayer),
);

export const aiSkills = Command.make("skills").pipe(
  Command.withDescription("Manage assistant skills"),
  Command.withSubcommands([skillsList, skillsGet, skillsUpload]),
);
