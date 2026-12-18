import { readFileSync } from "node:fs";
import path from "node:path";
import { Result } from "effect";
import type { SkillAssignments } from "../api/quills-api.js";
import { InvalidArgument } from "../errors/errors.js";

export type ParsedSkillInput = {
  readonly name: string;
  readonly whenToUse: string;
  readonly instructions: string;
  readonly assignments: SkillAssignments;
  readonly allowedTools: ReadonlyArray<string>;
  readonly enabled: boolean;
};

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseListValue(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner
      .split(",")
      .map((item) => stripQuotes(item))
      .filter((item) => item.length > 0);
  }
  return trimmed
    .split(",")
    .map((item) => stripQuotes(item))
    .filter((item) => item.length > 0);
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "true") return true;
    if (lower === "false") return false;
  }
  return fallback;
}

function parseAssignments(
  raw: unknown,
  meta: Record<string, unknown>,
): SkillAssignments {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    return {
      agent: parseBool(record.agent, false),
      copilot: parseBool(record.copilot, true),
    };
  }
  if (Array.isArray(raw)) {
    const values = new Set(raw.map((v) => String(v).trim().toLowerCase()));
    return {
      agent: values.has("agent"),
      copilot: values.has("copilot"),
    };
  }
  if (typeof raw === "string") {
    const values = new Set(
      parseListValue(raw).map((item) => item.toLowerCase()),
    );
    return {
      agent: values.has("agent"),
      copilot: values.has("copilot"),
    };
  }
  const hasExplicit = "agent" in meta || "copilot" in meta;
  if (hasExplicit) {
    return {
      agent: parseBool(meta.agent, false),
      copilot: parseBool(meta.copilot, true),
    };
  }
  return { agent: false, copilot: true };
}

function parseAllowedTools(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0);
  }
  if (typeof raw === "string") {
    return parseListValue(raw);
  }
  return [];
}

function parseScalarValue(raw: string): unknown {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw.startsWith("[") && raw.endsWith("]")) return parseListValue(raw);
  return stripQuotes(raw);
}

function parseNestedEntry(
  sub: string,
  listItems: string[],
  nestedObj: Record<string, unknown>,
): void {
  if (sub.startsWith("- ")) {
    listItems.push(stripQuotes(sub.slice(2)));
    return;
  }
  const subColon = sub.indexOf(":");
  if (subColon <= 0) return;
  const subKey = sub.slice(0, subColon).trim();
  const subVal = sub.slice(subColon + 1).trim();
  nestedObj[subKey] =
    subVal === "true" ? true : subVal === "false" ? false : stripQuotes(subVal);
}

function parseNestedBlock(
  lines: ReadonlyArray<string>,
  startIndex: number,
): { readonly value: unknown; readonly nextIndex: number } {
  const listItems: string[] = [];
  const nestedObj: Record<string, unknown> = {};
  let j = startIndex;
  while (j < lines.length && /^\s+/.test(lines[j]!)) {
    parseNestedEntry(lines[j]!.trim(), listItems, nestedObj);
    j++;
  }
  const value =
    listItems.length > 0
      ? listItems
      : Object.keys(nestedObj).length > 0
        ? nestedObj
        : undefined;
  return { value, nextIndex: j - 1 };
}

function parseFrontmatterBlock(raw: string): {
  readonly meta: Record<string, unknown>;
  readonly body: string;
} {
  const normalized = raw.replace(/\r\n?/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: {}, body: normalized.trim() };
  }
  const end = normalized.indexOf("\n---", 4);
  if (end === -1) {
    return { meta: {}, body: normalized.trim() };
  }
  const header = normalized.slice(4, end);
  const body = normalized
    .slice(end + 4)
    .replace(/^\n+/, "")
    .trim();
  const meta: Record<string, unknown> = {};
  const lines = header.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || /^\s+/.test(line)) continue;
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim();
    const rest = line.slice(colon + 1).trim();

    if (rest === "") {
      const nested = parseNestedBlock(lines, i + 1);
      i = nested.nextIndex;
      if (nested.value !== undefined) meta[key] = nested.value;
      continue;
    }

    meta[key] = parseScalarValue(rest);
  }
  return { meta, body };
}

function normalizeSkillObject(
  record: Record<string, unknown>,
  fallbackInstructions?: string,
): Result.Result<ParsedSkillInput, InvalidArgument> {
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const whenToUse =
    typeof record.whenToUse === "string"
      ? record.whenToUse.trim()
      : typeof record.when_to_use === "string"
        ? record.when_to_use.trim()
        : typeof record.description === "string"
          ? record.description.trim()
          : "";
  const instructions =
    typeof record.instructions === "string"
      ? record.instructions.trim()
      : (fallbackInstructions ?? "").trim();

  if (!name) {
    return Result.fail(
      new InvalidArgument({
        message: 'Skill file is missing required "name" field.',
      }),
    );
  }
  if (!whenToUse) {
    return Result.fail(
      new InvalidArgument({
        message: 'Skill file is missing required "whenToUse" field.',
      }),
    );
  }
  if (!instructions) {
    return Result.fail(
      new InvalidArgument({
        message: 'Skill file is missing required "instructions" content.',
      }),
    );
  }

  return Result.succeed({
    name,
    whenToUse,
    instructions,
    assignments: parseAssignments(record.assignments, record),
    allowedTools: parseAllowedTools(
      record.allowedTools ?? record.allowed_tools,
    ),
    enabled: parseBool(record.enabled, true),
  });
}

export function parseSkillContent(
  raw: string,
  filePath: string,
): Result.Result<ParsedSkillInput, InvalidArgument> {
  const ext = path.extname(filePath).toLowerCase();
  const trimmed = raw.trim();
  if (ext === ".json" || trimmed.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return Result.fail(
        new InvalidArgument({
          message: `Skill file ${filePath} is not valid JSON.`,
        }),
      );
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Result.fail(
        new InvalidArgument({
          message: `Skill file ${filePath} must contain a JSON object.`,
        }),
      );
    }
    return normalizeSkillObject(parsed as Record<string, unknown>);
  }

  const { meta, body } = parseFrontmatterBlock(raw);
  return normalizeSkillObject(meta, body);
}

export function readSkillFile(
  filePath: string,
): Result.Result<ParsedSkillInput, InvalidArgument> {
  let raw: string;
  try {
    raw = readFileSync(path.resolve(filePath), "utf8");
  } catch {
    return Result.fail(
      new InvalidArgument({
        message: `Could not read skill file: ${filePath}`,
      }),
    );
  }
  return parseSkillContent(raw, filePath);
}
