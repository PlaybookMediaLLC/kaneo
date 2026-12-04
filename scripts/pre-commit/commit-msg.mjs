#!/usr/bin/env node
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED_TYPES = new Set([
  "build",
  "chore",
  "ci",
  "docs",
  "feat",
  "fix",
  "perf",
  "refactor",
  "revert",
  "style",
  "test",
]);

const MAX_HEADER_LENGTH = 100;
const MAX_LINE_LENGTH = 100;
const URL_RE = /\bhttps?:\/\/\S+/;
const CASED_LETTER_START_RE = /^[\p{Ll}\p{Lu}\p{Lt}]/u;
const UPPER_START_RE = /^\p{Lu}/u;
const QUOTED_SUBSTRING_RE = /`.*?`|".*?"|'.*?'/g;

const SEMVER_RE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const IGNORED_PATTERNS = [
  /^((Merge pull request)|(Merge (.*?) into (.*?)|(Merge branch (.*?)))(?:\r?\n)*$)/m,
  /^(Merge tag (.*?))(?:\r?\n)*$/m,
  /^(R|r)evert (.*)/,
  /^(R|r)eapply (.*)/,
  /^(amend|fixup|squash)!/,
  /^(Merged (.*?)(in|into) (.*)|Merged PR (.*): (.*))/,
  /^Merge remote-tracking branch(\s*)(.*)/,
  /^Automatic merge(.*)/,
  /^Auto-merged (.*?) into (.*)/,
];

function isSemverReleaseCommit(message) {
  const firstLine = message.split("\n")[0] ?? "";
  const stripped = firstLine
    .replace(/^chore(\([^)]+\))?:/, "")
    .replace(/\[(skip|ci)(-|\s)(ci|skip)\]/i, "")
    .replace(/\((skip|ci)(-|\s)(ci|skip)\)/i, "")
    .trim();
  return SEMVER_RE.test(stripped);
}

export function isIgnoredCommitMessage(message) {
  if (isSemverReleaseCommit(message)) return true;
  return IGNORED_PATTERNS.some((pattern) => pattern.test(message));
}

export function stripGitComments(rawMessage) {
  const normalized = rawMessage.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const kept = [];
  for (const line of lines) {
    if (
      line.startsWith("# ------------------------ >8 ------------------------")
    ) {
      break;
    }
    if (line.startsWith("#")) continue;
    kept.push(line);
  }
  return kept.join("\n").replace(/^\n+/, "").replace(/\n+$/, "");
}

/**
 * Mirrors `@commitlint/rules/lib/subject-case.js` + `@commitlint/ensure/lib/case.js`
 * for `never: ["sentence-case", "start-case", "pascal-case", "upper-case"]`.
 */
function checkSubjectCase(subject) {
  if (!subject || !CASED_LETTER_START_RE.test(subject)) return null;
  const unquoted = subject.replace(QUOTED_SUBSTRING_RE, "").trim();
  if (!unquoted || /^\d/.test(unquoted)) return null;
  if (UPPER_START_RE.test(unquoted)) {
    return "subject must not be sentence-case, start-case, pascal-case, upper-case [subject-case]";
  }
  return null;
}

function validateHeader(header, errors) {
  if (header !== header.trim()) {
    errors.push(
      "header must not have leading or trailing whitespace [header-trim]",
    );
  }
  if (header.length > MAX_HEADER_LENGTH) {
    errors.push(
      `header must not be longer than ${MAX_HEADER_LENGTH} characters, current length is ${header.length} [header-max-length]`,
    );
  }

  const trimmed = header.trim();
  const match = /^([^\s(:!]+)(?:\(([^)]*)\))?!?: (.*)$/.exec(trimmed);
  if (!match) {
    const colonMatch = /^([^\s(:!]+)(?:\(([^)]*)\))?!?:(.*)$/.exec(trimmed);
    if (colonMatch && colonMatch[3].trim() === "") {
      errors.push("subject may not be empty [subject-empty]");
    } else {
      errors.push("subject may not be empty [subject-empty]");
      errors.push("type may not be empty [type-empty]");
    }
    return;
  }

  const [, type, , subject] = match;
  if (!type) {
    errors.push("type may not be empty [type-empty]");
  } else {
    if (type !== type.toLowerCase()) {
      errors.push("type must be lower-case [type-case]");
    }
    if (!ALLOWED_TYPES.has(type)) {
      errors.push(
        `type must be one of [${[...ALLOWED_TYPES].join(", ")}] [type-enum]`,
      );
    }
  }

  if (!subject || subject.trim().length === 0) {
    errors.push("subject may not be empty [subject-empty]");
    return;
  }
  if (subject.endsWith(".")) {
    errors.push("subject may not end with full stop [subject-full-stop]");
  }
  const caseError = checkSubjectCase(subject);
  if (caseError) errors.push(caseError);
}

function validateBodyAndFooter(lines, errors) {
  const bodyLines = lines.slice(1);
  if (bodyLines.length === 0) return;

  for (const line of bodyLines) {
    if (line.length > MAX_LINE_LENGTH && !URL_RE.test(line)) {
      errors.push(
        `body/footer's lines must not be longer than ${MAX_LINE_LENGTH} characters [body-max-line-length]`,
      );
      break;
    }
  }
}

export function validateCommitMessage(rawMessage) {
  const message = stripGitComments(rawMessage);
  if (!message || isIgnoredCommitMessage(message)) {
    return { valid: true, ignored: true, errors: [] };
  }

  const lines = message.split("\n");
  const errors = [];
  validateHeader(lines[0] ?? "", errors);
  validateBodyAndFooter(lines, errors);

  return {
    valid: errors.length === 0,
    ignored: false,
    errors,
  };
}

function isDirectCliInvocation() {
  if (!process.argv[1]) return false;
  try {
    return (
      realpathSync(fileURLToPath(import.meta.url)) ===
      realpathSync(process.argv[1])
    );
  } catch {
    return resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
  }
}

function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error(
      "Usage: node scripts/pre-commit/commit-msg.mjs <commit-msg-file>",
    );
    process.exit(1);
  }
  const rawMessage = readFileSync(filePath, "utf8");
  const result = validateCommitMessage(rawMessage);
  if (result.valid) return;

  console.error("✗ Invalid commit message (expected Conventional Commits):");
  for (const error of result.errors) {
    console.error(`  ✖ ${error}`);
  }
  console.error(
    '  Example: "feat(web): add keyboard shortcut for board filters"',
  );
  process.exit(1);
}

if (isDirectCliInvocation()) {
  main();
}
