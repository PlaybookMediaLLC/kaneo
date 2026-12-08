#!/usr/bin/env node
/**
 * Fast (<5s) agent inner-loop verification for changed or explicitly listed files.
 * Runs scoped AST guardrails, architectural law checks, and integrity checks
 * without booting full-repo builds or typechecks.
 */
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runGuardrails } from "../guardrails/run.mjs";
import { checkArchitecture } from "./architecture-check.mjs";
import { checkVerificationIntegrity } from "./check-integrity.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function parseArgs(argv) {
  const files = [];
  let json = false;
  for (const arg of argv) {
    if (arg === "--json") json = true;
    else if (!arg.startsWith("-")) files.push(arg);
  }
  return { files, json };
}

export function runAgentFastCheck({ rootDir = ROOT, files = [] } = {}) {
  const startedAt = performance.now();
  const existingFiles = files
    .map((f) => f.replace(/\\/g, "/").replace(/^\.\//, ""))
    .filter((f) => existsSync(join(rootDir, f)));

  const guardrails = runGuardrails({
    rootDir,
    mode: "changed",
    files: existingFiles.length > 0 ? existingFiles : null,
    writeReport: false,
  });

  const rawArchFiles =
    existingFiles.length > 0
      ? existingFiles
      : (guardrails.scannedFilePaths ?? []);
  const archFiles = rawArchFiles.filter((f) =>
    /^(apps|packages|plugins)\//.test(f),
  );
  const arch =
    archFiles.length > 0
      ? checkArchitecture({ rootDir, files: archFiles })
      : { ok: true, scannedFiles: 0, violations: [] };

  const integrity = checkVerificationIntegrity({ rootDir });

  const ok = guardrails.ok && arch.ok && integrity.ok;
  return {
    ok,
    durationMs: Math.round(performance.now() - startedAt),
    guardrails: {
      ok: guardrails.ok,
      scannedFiles: guardrails.scannedFiles,
      regressions: guardrails.regressions,
      migrationViolations: guardrails.migrations?.violations ?? [],
      ratchetViolations: guardrails.ratchetViolations,
    },
    architecture: {
      ok: arch.ok,
      scannedFiles: arch.scannedFiles,
      violations: arch.violations,
    },
    integrity: {
      ok: integrity.ok,
      violations: integrity.violations,
    },
  };
}

function printItems(items, format) {
  for (const item of items ?? []) console.error(format(item));
}

function printHuman(result) {
  const icon = result.ok ? "✓" : "✗";
  console.log(
    `${icon} agent-fast-check ${result.ok ? "passed" : "failed"} in ${result.durationMs}ms (guardrails: ${result.guardrails.scannedFiles} files, arch: ${result.architecture.scannedFiles} files)`,
  );
  printItems(
    result.guardrails.regressions,
    (r) => `  [guardrails/${r.rule}] ${r.file}:${r.line} — ${r.message}`,
  );
  printItems(
    result.guardrails.migrationViolations,
    (m) => `  [migration] ${m}`,
  );
  printItems(result.guardrails.ratchetViolations, (r) => `  [ratchet] ${r}`);
  printItems(
    result.architecture.violations,
    (v) => `  [${v.adr}/${v.rule}] ${v.file}:${v.line} — ${v.reason}`,
  );
  printItems(result.integrity.violations, (v) => `  [integrity] ${v}`);
}

function main() {
  const { files, json } = parseArgs(process.argv.slice(2));
  const result = runAgentFastCheck({ rootDir: ROOT, files });
  if (json) console.log(JSON.stringify(result, null, 2));
  else printHuman(result);
  if (!result.ok) process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
