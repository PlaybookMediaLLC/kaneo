#!/usr/bin/env node
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { scanSource } from "./ast-scanner.mjs";
import {
  evaluateAgainstBaseline,
  loadBaseline,
  saveBaseline,
} from "./baseline.mjs";
import { checkMigrations } from "./check-migrations.mjs";
import {
  checkRatchetIntegrity,
  gitExec,
  resolveBaseRef,
} from "./git-utils.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const SCANNABLE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);
const SCAN_ROOTS = [
  "apps/api/src",
  "apps/web/src",
  "packages",
  "scripts/guardrails",
  "tests",
];
const IGNORED_SEGMENTS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".cache",
  ".next",
  ".turbo",
  "generated",
  "vendor",
  "drizzle",
]);
const IGNORED_FILENAMES = new Set(["routeTree.gen.ts"]);

function parseArgs(argv) {
  const options = {
    mode: "changed",
    base: null,
    json: false,
    updateBaseline: false,
    acceptRatchetReset: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--all") options.mode = "all";
    else if (arg === "--changed") options.mode = "changed";
    else if (arg === "--json") options.json = true;
    else if (arg === "--update-baseline") options.updateBaseline = true;
    else if (arg === "--i-accept-ratchet-reset")
      options.acceptRatchetReset = true;
    else if (arg === "--base" && argv[index + 1]) {
      options.base = argv[index + 1];
      index += 1;
    }
  }
  return options;
}

function isScannableFile(relPath) {
  const normalized = relPath.replace(/\\/g, "/");
  if (!SCAN_ROOTS.some((prefix) => normalized.startsWith(`${prefix}/`))) {
    return false;
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => IGNORED_SEGMENTS.has(segment))) return false;
  if (IGNORED_FILENAMES.has(segments.at(-1))) return false;
  return [...SCANNABLE_EXTENSIONS].some((ext) => normalized.endsWith(ext));
}

function collectAllFiles(rootDir) {
  const files = [];
  function walk(absDir) {
    if (!existsSync(absDir)) return;
    for (const entry of readdirSync(absDir, { withFileTypes: true })) {
      if (IGNORED_SEGMENTS.has(entry.name)) continue;
      const absPath = join(absDir, entry.name);
      if (entry.isDirectory()) {
        walk(absPath);
      } else if (entry.isFile()) {
        const rel = relative(rootDir, absPath).replace(/\\/g, "/");
        if (isScannableFile(rel)) files.push(rel);
      }
    }
  }
  for (const scanRoot of SCAN_ROOTS) walk(join(rootDir, scanRoot));
  return files.sort();
}

function gitLines(rootDir, args) {
  try {
    return gitExec(rootDir, args)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function collectChangedFiles(rootDir, baseRef) {
  const changed = new Set([
    ...gitLines(rootDir, ["diff", "--name-only", "--diff-filter=ACMR"]),
    ...gitLines(rootDir, [
      "diff",
      "--cached",
      "--name-only",
      "--diff-filter=ACMR",
    ]),
    ...gitLines(rootDir, ["ls-files", "--others", "--exclude-standard"]),
  ]);
  if (baseRef) {
    for (const file of gitLines(rootDir, [
      "diff",
      "--name-only",
      "--diff-filter=ACMR",
      `${baseRef}...HEAD`,
    ])) {
      changed.add(file);
    }
  }
  return [...changed]
    .filter((file) => isScannableFile(file) && existsSync(join(rootDir, file)))
    .sort();
}

function writeStaticReport(rootDir, summary) {
  const reportDir = join(rootDir, ".cache/guardrails");
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(
    join(reportDir, "static-guardrails.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
    "utf8",
  );
}

function scanFiles(rootDir, files, structural) {
  const findings = [];
  for (const relPath of files) {
    const source = readFileSync(join(rootDir, relPath), "utf8");
    findings.push(...scanSource(relPath, source, structural));
  }
  return findings;
}

function buildBaselineUpdateResult(baselinePath, findings, meta) {
  const saved = saveBaseline(baselinePath, findings);
  return {
    ok: meta.migrations.ok,
    ...meta,
    totalFindings: findings.length,
    baselineEntries: Object.keys(saved.entries).length,
    regressions: [],
    baselined: findings,
    resolvedEntries: [],
    ratchetViolations: [],
  };
}

export function runGuardrails({
  rootDir = ROOT,
  mode = "changed",
  base = null,
  updateBaseline = false,
  acceptRatchetReset = false,
} = {}) {
  if (updateBaseline && !acceptRatchetReset) {
    throw new Error(
      "Refusing to overwrite baseline without --i-accept-ratchet-reset. Fix violations instead of expanding baseline.",
    );
  }
  if (updateBaseline && mode !== "all") {
    throw new Error("Baseline generation requires --all mode.");
  }

  const budgets = JSON.parse(
    readFileSync(join(rootDir, "scripts/guardrails/budgets.json"), "utf8"),
  );
  const baseRef = resolveBaseRef(rootDir, base);
  const files =
    mode === "all"
      ? collectAllFiles(rootDir)
      : collectChangedFiles(rootDir, baseRef);
  const findings = scanFiles(rootDir, files, budgets.structural);
  const baselinePath = join(rootDir, "scripts/guardrails/baseline.json");
  const migrations = checkMigrations({ rootDir, baseRef });

  if (updateBaseline) {
    return buildBaselineUpdateResult(baselinePath, findings, {
      mode,
      scannedFiles: files.length,
      migrations,
    });
  }

  const evaluation = evaluateAgainstBaseline(
    findings,
    loadBaseline(baselinePath),
    files,
  );
  const ratchetViolations = checkRatchetIntegrity(rootDir, baseRef);
  const summary = {
    timestamp: new Date().toISOString(),
    ok:
      evaluation.regressions.length === 0 &&
      migrations.ok &&
      ratchetViolations.length === 0,
    mode,
    baseRef,
    scannedFiles: files.length,
    regressions: evaluation.regressions,
    ratchetViolations,
    baselinedCount: evaluation.baselined.length,
    resolvedEntriesCount: evaluation.resolvedEntries.length,
    migrations,
  };
  writeStaticReport(rootDir, summary);
  return { ...summary, resolvedEntries: evaluation.resolvedEntries };
}

function printReport(result, json) {
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.regressions.length > 0) {
    console.error(
      `✗ Guardrails found ${result.regressions.length} new violation(s) across ${result.scannedFiles} scanned file(s):`,
    );
    for (const item of result.regressions) {
      console.error(
        `  [${item.rule}] ${item.file}:${item.line} — ${item.message}`,
      );
    }
  } else {
    console.log(
      `✓ Static guardrails passed (${result.scannedFiles} file(s) scanned, 0 new violations, ${result.baselinedCount ?? 0} legacy baselined)`,
    );
  }
  for (const violation of result.ratchetViolations ?? []) {
    console.error(`  [ratchet] ${violation}`);
  }
  if (!result.migrations.ok) {
    for (const violation of result.migrations.violations) {
      console.error(`  [migration] ${violation}`);
    }
  } else {
    console.log(
      `✓ Migration guardrails passed (${result.migrations.checkedAdded} added SQL checked)`,
    );
  }
  if (result.resolvedEntries.length > 0) {
    console.log(
      `ℹ ${result.resolvedEntries.length} legacy baseline entr(y/ies) were improved!`,
    );
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = runGuardrails({
    rootDir: ROOT,
    mode: options.mode,
    base: options.base,
    updateBaseline: options.updateBaseline,
    acceptRatchetReset: options.acceptRatchetReset,
  });
  printReport(result, options.json);
  if (!result.ok) process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
