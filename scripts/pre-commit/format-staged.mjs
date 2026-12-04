import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { matchesAnyGlob, resolveFmtOptions } from "./config-cache.mjs";
import { readStagedBlobBuffer, stageFiles } from "./git-staged.mjs";

const UTF8_FATAL_DECODER = new TextDecoder("utf-8", { fatal: true });

const FORMATTABLE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".json",
  ".jsonc",
  ".json5",
  ".css",
  ".scss",
  ".less",
  ".html",
  ".md",
  ".mdx",
  ".yaml",
  ".yml",
  ".graphql",
  ".gql",
  ".vue",
  ".svelte",
  ".astro",
  ".toml",
]);

function decodeUtf8OrNull(buffer) {
  if (buffer.includes(0)) return null;
  try {
    return UTF8_FATAL_DECODER.decode(buffer);
  } catch {
    return null;
  }
}

export function selectFormattableFiles(files, fmtConfig) {
  const ignorePatterns = fmtConfig?.ignorePatterns ?? [];
  return files.filter((relPath) => {
    const ext = extname(relPath).toLowerCase();
    if (!FORMATTABLE_EXTENSIONS.has(ext)) return false;
    return !matchesAnyGlob(relPath, ignorePatterns);
  });
}

function formatErrorText(filePath, errors) {
  const first = errors[0];
  const message = first?.message ?? "Unknown format error";
  return `${filePath}: ${message}`;
}

async function formatFullyStagedFile({
  oxfmt,
  rootDir,
  relPath,
  fmtConfig,
  checkOnly,
}) {
  const absPath = join(rootDir, relPath);
  const source = decodeUtf8OrNull(readFileSync(absPath));
  if (source == null) return { status: "skipped", relPath };

  const options = resolveFmtOptions(relPath, fmtConfig);
  const result = await oxfmt.format(relPath, source, options);

  if (result.errors?.length > 0) {
    return {
      status: "error",
      relPath,
      message: formatErrorText(relPath, result.errors),
    };
  }
  if (result.code === source) return { status: "clean", relPath };

  if (checkOnly) {
    return {
      status: "unformatted",
      relPath,
      message: `${relPath}: not formatted (run "pnpm exec vp fmt ${relPath}")`,
    };
  }

  writeFileSync(absPath, result.code, "utf8");
  return { status: "fixed", relPath };
}

async function formatPartiallyStagedFile({
  oxfmt,
  rootDir,
  relPath,
  fmtConfig,
}) {
  const stagedSource = decodeUtf8OrNull(readStagedBlobBuffer(rootDir, relPath));
  if (stagedSource == null) return { status: "skipped", relPath };

  const options = resolveFmtOptions(relPath, fmtConfig);
  const result = await oxfmt.format(relPath, stagedSource, options);

  if (result.errors?.length > 0) {
    return {
      status: "error",
      relPath,
      message: formatErrorText(relPath, result.errors),
    };
  }
  if (result.code !== stagedSource) {
    return {
      status: "unformatted",
      relPath,
      message: `${relPath}: partially staged file has unformatted staged changes (format and re-stage; auto-write skipped to protect unstaged edits)`,
    };
  }
  return { status: "clean", relPath };
}

export async function formatStagedFiles({
  rootDir,
  staged,
  fmtConfig,
  oxfmtMainPath,
  checkOnly = false,
}) {
  const fully = selectFormattableFiles(staged.fullyStaged, fmtConfig);
  const partial = selectFormattableFiles(staged.partiallyStaged, fmtConfig);
  const totalMatched = fully.length + partial.length;

  if (totalMatched === 0) {
    return {
      ok: true,
      checked: 0,
      fixed: [],
      errors: [],
      durationMs: 0,
    };
  }

  const startedAt = performance.now();
  const oxfmt = await import(pathToFileURL(oxfmtMainPath).href);

  const outcomes = await Promise.all([
    ...fully.map((relPath) =>
      formatFullyStagedFile({
        oxfmt,
        rootDir,
        relPath,
        fmtConfig,
        checkOnly,
      }),
    ),
    ...partial.map((relPath) =>
      formatPartiallyStagedFile({ oxfmt, rootDir, relPath, fmtConfig }),
    ),
  ]);

  const fixed = [];
  const errors = [];
  for (const outcome of outcomes) {
    if (outcome.status === "fixed") fixed.push(outcome.relPath);
    else if (outcome.status === "error" || outcome.status === "unformatted") {
      errors.push(outcome.message);
    }
  }

  if (fixed.length > 0) {
    await stageFiles(rootDir, fixed);
  }

  return {
    ok: errors.length === 0,
    checked: totalMatched,
    fixed,
    errors,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
