#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCachedViteConfig, resolveVitePlusTools } from "./config-cache.mjs";
import { formatStagedFiles } from "./format-staged.mjs";
import {
  getStagedFiles,
  listIndexedFiles,
  readStagedBlobBuffer,
} from "./git-staged.mjs";
import { runStagedGuardrails } from "./guardrails-staged.mjs";
import { lintStagedFiles } from "./lint-staged.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const activeI18nTempDirs = new Set();
let i18nSignalHandlersInstalled = false;

function registerI18nTempDir(dir) {
  activeI18nTempDirs.add(dir);
  if (!i18nSignalHandlersInstalled) {
    i18nSignalHandlersInstalled = true;
    for (const sig of ["SIGINT", "SIGTERM"]) {
      process.once(sig, () => {
        for (const tempDir of activeI18nTempDirs) {
          rmSync(tempDir, { recursive: true, force: true });
          activeI18nTempDirs.delete(tempDir);
        }
        process.exit(sig === "SIGINT" ? 130 : 143);
      });
    }
  }
}

function emptyResults() {
  return {
    fmt: { ok: true, checked: 0, fixed: [], errors: [], durationMs: 0 },
    lint: { ok: true, checked: 0, output: "", durationMs: 0 },
    guardrails: {
      ok: true,
      scannedFiles: 0,
      checkedMigrations: false,
      checkedRatchet: false,
      regressions: [],
      migrationViolations: [],
      ratchetViolations: [],
      durationMs: 0,
    },
    i18n: { ok: true, ran: false, output: "", durationMs: 0 },
  };
}

function parseArgs(argv) {
  let checkOnly = false;
  let base = null;
  let cwd = ROOT;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") checkOnly = true;
    else if (arg === "--base" && argv[i + 1]) {
      base = argv[i + 1];
      i += 1;
    } else if (arg === "--cwd" && argv[i + 1]) {
      cwd = resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { checkOnly, base, cwd };
}

function hasStagedLocaleJson(staged) {
  return staged.allTouched.some(
    (relPath) =>
      relPath.startsWith("i18n/") &&
      !relPath.slice("i18n/".length).includes("/") &&
      relPath.endsWith(".json") &&
      relPath !== "i18n/schema.json",
  );
}

function spawnI18nCheck(rootDir, i18nTempDir) {
  return new Promise((resolvePromise) => {
    const child = spawn(
      process.execPath,
      [join(rootDir, "scripts/i18n/check.mjs")],
      {
        cwd: rootDir,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, KANEO_I18N_DIR: i18nTempDir },
      },
    );
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolvePromise(result);
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      finish({
        ok: false,
        output: `Failed to run i18n:check: ${error.message}`,
      });
    });
    child.on("close", (code) => {
      finish({ ok: code === 0, output: `${stdout}${stderr}`.trim() });
    });
  });
}

async function runI18nCheck(rootDir, staged) {
  if (!hasStagedLocaleJson(staged)) {
    return { ok: true, ran: false, output: "", durationMs: 0 };
  }
  const startedAt = performance.now();
  const tempDir = mkdtempSync(join(tmpdir(), "kaneo-precommit-i18n-"));
  registerI18nTempDir(tempDir);
  try {
    // Materialize the exact git index snapshot of i18n/*.json so unstaged
    // sibling edits cannot hide missing keys or break a valid commit.
    const indexedLocaleFiles = listIndexedFiles(rootDir, "i18n").filter(
      (relPath) =>
        relPath.startsWith("i18n/") &&
        !relPath.slice("i18n/".length).includes("/") &&
        relPath.endsWith(".json") &&
        relPath !== "i18n/schema.json",
    );
    for (const relPath of indexedLocaleFiles) {
      writeFileSync(
        join(tempDir, basename(relPath)),
        readStagedBlobBuffer(rootDir, relPath),
      );
    }
    const result = await spawnI18nCheck(rootDir, tempDir);
    return {
      ok: result.ok,
      ran: true,
      output: result.output,
      durationMs: Math.round(performance.now() - startedAt),
    };
  } finally {
    activeI18nTempDirs.delete(tempDir);
    rmSync(tempDir, { recursive: true, force: true });
  }
}

function printFailures({ fmt, lint, guardrails, i18n }) {
  if (!fmt.ok) {
    console.error("✗ Format check failed:");
    for (const err of fmt.errors) console.error(`  ${err}`);
  }
  if (!lint.ok) {
    console.error("✗ Oxlint failed:");
    if (lint.output) console.error(lint.output);
  }
  if (!guardrails.ok) {
    console.error("✗ Guardrails failed:");
    for (const item of guardrails.regressions) {
      console.error(
        `  [${item.rule}] ${item.file}:${item.line} — ${item.message}`,
      );
    }
    for (const violation of guardrails.ratchetViolations) {
      console.error(`  [ratchet] ${violation}`);
    }
    for (const violation of guardrails.migrationViolations) {
      console.error(`  [migration] ${violation}`);
    }
  }
  if (!i18n.ok) {
    console.error("✗ i18n locale parity failed:");
    if (i18n.output) console.error(i18n.output);
  }
}

function formatSummaryLine(totalMs, { fmt, lint, guardrails, i18n }) {
  const parts = [];
  if (fmt.checked > 0) {
    const fixedNote =
      fmt.fixed.length > 0 ? `, re-staged ${fmt.fixed.length}` : "";
    parts.push(`fmt ${fmt.durationMs}ms${fixedNote}`);
  }
  if (lint.checked > 0) parts.push(`lint ${lint.durationMs}ms`);
  if (
    guardrails.scannedFiles > 0 ||
    guardrails.checkedMigrations ||
    guardrails.checkedRatchet
  ) {
    parts.push(`guardrails ${guardrails.durationMs}ms`);
  }
  if (i18n.ran) parts.push(`i18n ${i18n.durationMs}ms`);
  const detail =
    parts.length > 0 ? ` (${parts.join(", ")})` : " (no matching staged files)";
  return `✓ pre-commit passed in ${totalMs}ms${detail}`;
}

export async function runPreCommit({
  rootDir = ROOT,
  checkOnly = false,
  base = null,
} = {}) {
  const startedAt = performance.now();
  const staged = await getStagedFiles(rootDir);
  const baseResults = emptyResults();

  if (staged.allTouched.length === 0) {
    return {
      ok: true,
      totalMs: Math.round(performance.now() - startedAt),
      stagedCount: 0,
      ...baseResults,
    };
  }

  if (staged.addedOrModified.length === 0) {
    // Only deletions (or non-regular modes) were staged.
    const [guardrails, i18n] = await Promise.all([
      runStagedGuardrails({ rootDir, staged, base }),
      runI18nCheck(rootDir, staged),
    ]);
    return {
      ok: guardrails.ok && i18n.ok,
      totalMs: Math.round(performance.now() - startedAt),
      stagedCount: staged.allTouched.length,
      ...baseResults,
      guardrails,
      i18n,
    };
  }

  const tools = resolveVitePlusTools(rootDir);
  const config = await loadCachedViteConfig(rootDir, tools);

  // Stage 1 (piped): format staged files first so lint & AST guardrails see formatted code.
  const fmt = await formatStagedFiles({
    rootDir,
    staged,
    fmtConfig: config.fmtConfig,
    oxfmtMainPath: tools.oxfmtMainPath,
    checkOnly,
  });

  if (!fmt.ok) {
    return {
      ok: false,
      totalMs: Math.round(performance.now() - startedAt),
      stagedCount: staged.allTouched.length,
      ...baseResults,
      fmt,
    };
  }

  // Stage 2 (parallel): run independent read-only checks concurrently.
  const [lint, guardrails, i18n] = await Promise.all([
    lintStagedFiles({
      rootDir,
      staged,
      lintConfig: config.lintConfig,
      lintIgnorePatterns: config.lintIgnorePatterns,
      oxlintBinPath: tools.oxlintBinPath,
      oxlintConfigPath: config.oxlintConfigPath,
    }),
    runStagedGuardrails({ rootDir, staged, base }),
    runI18nCheck(rootDir, staged),
  ]);

  const ok = fmt.ok && lint.ok && guardrails.ok && i18n.ok;
  return {
    ok,
    totalMs: Math.round(performance.now() - startedAt),
    stagedCount: staged.allTouched.length,
    fmt,
    lint,
    guardrails,
    i18n,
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

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = await runPreCommit({
    rootDir: options.cwd,
    checkOnly: options.checkOnly,
    base: options.base,
  });

  if (!result.ok) {
    printFailures(result);
    process.exit(1);
  }
  console.log(formatSummaryLine(result.totalMs, result));
}

if (isDirectCliInvocation()) {
  await main();
}
