import { readFileSync } from "node:fs";
import { join } from "node:path";
import { evaluateAgainstBaseline } from "../guardrails/baseline.mjs";
import {
  checkRatchetIntegrity,
  resolveBaseRef,
} from "../guardrails/git-utils.mjs";
import { isScannableFile } from "../guardrails/paths.mjs";
import { tryReadStagedBlob } from "./git-staged.mjs";

const RATCHET_FILES = new Set([
  "scripts/guardrails/baseline.json",
  "scripts/guardrails/budgets.json",
]);

/**
 * Read from disk ONLY for fully staged files (whose working-tree contents equal
 * the index, including any auto-format re-staging). For every other path
 * (partially staged, staged-then-deleted, or unstaged baseline/budgets/journals),
 * read strictly from the git index so unstaged working-tree edits can never
 * bypass or falsify pre-commit checks.
 */
function makeIndexFileReader(rootDir, fullyStagedSet) {
  return function readEffectiveFile(relPath) {
    if (fullyStagedSet.has(relPath)) {
      return readFileSync(join(rootDir, relPath), "utf8");
    }
    return tryReadStagedBlob(rootDir, relPath);
  };
}

function parseIndexedJson(relPath, readEffectiveFile, fallbackValue) {
  const raw = readEffectiveFile(relPath);
  if (raw == null) return { ok: true, data: fallbackValue, error: null };
  try {
    return { ok: true, data: JSON.parse(raw), error: null };
  } catch (error) {
    return {
      ok: false,
      data: null,
      error: `${relPath} is invalid JSON (${error instanceof Error ? error.message : String(error)})`,
    };
  }
}

async function runAstCheck({ scannableFiles, readEffectiveFile }) {
  if (scannableFiles.length === 0) {
    return { scannedFiles: 0, regressions: [], configErrors: [] };
  }

  const budgetsParsed = parseIndexedJson(
    "scripts/guardrails/budgets.json",
    readEffectiveFile,
    null,
  );
  const baselineParsed = parseIndexedJson(
    "scripts/guardrails/baseline.json",
    readEffectiveFile,
    { version: 1, entries: {} },
  );

  const configErrors = [];
  if (!budgetsParsed.ok || !budgetsParsed.data?.structural) {
    configErrors.push(
      budgetsParsed.error ?? "scripts/guardrails/budgets.json is missing.",
    );
  }
  if (!baselineParsed.ok) {
    configErrors.push(baselineParsed.error);
  }
  if (configErrors.length > 0) {
    return { scannedFiles: 0, regressions: [], configErrors };
  }

  const { scanSource } = await import("../guardrails/ast-scanner.mjs");
  const findings = [];
  for (const relPath of scannableFiles) {
    const source = readEffectiveFile(relPath);
    if (source == null) {
      configErrors.push(
        `Failed to read staged file "${relPath}" from git index.`,
      );
      continue;
    }
    findings.push(
      ...scanSource(relPath, source, budgetsParsed.data.structural),
    );
  }

  const evaluation = evaluateAgainstBaseline(
    findings,
    baselineParsed.data,
    scannableFiles,
  );
  return {
    scannedFiles: scannableFiles.length,
    regressions: evaluation.regressions,
    configErrors,
  };
}

export async function runStagedGuardrails({ rootDir, staged, base = null }) {
  const scannableFiles = staged.addedOrModified.filter((relPath) =>
    isScannableFile(relPath),
  );
  const hasMigrationChanges = staged.allTouched.some((relPath) =>
    relPath.startsWith("apps/api/drizzle/"),
  );
  const touchedRatchetFiles = new Set(
    staged.allTouched.filter((relPath) => RATCHET_FILES.has(relPath)),
  );

  if (
    scannableFiles.length === 0 &&
    !hasMigrationChanges &&
    touchedRatchetFiles.size === 0
  ) {
    return {
      ok: true,
      scannedFiles: 0,
      checkedMigrations: false,
      checkedRatchet: false,
      regressions: [],
      migrationViolations: [],
      ratchetViolations: [],
      durationMs: 0,
    };
  }

  const startedAt = performance.now();
  const readEffectiveFile = makeIndexFileReader(
    rootDir,
    new Set(staged.fullyStaged),
  );

  const needsBaseRef = hasMigrationChanges || touchedRatchetFiles.size > 0;
  const baseRef = needsBaseRef ? resolveBaseRef(rootDir, base) : null;

  const astResult = await runAstCheck({
    scannableFiles,
    readEffectiveFile,
  });

  let migrationViolations = [];
  if (hasMigrationChanges) {
    const { checkMigrations } =
      await import("../guardrails/check-migrations.mjs");
    const mig = checkMigrations({
      rootDir,
      baseRef,
      stagedOnly: true,
      readFile: readEffectiveFile,
    });
    migrationViolations = mig.violations;
  }

  const ratchetViolations = [...astResult.configErrors];
  if (touchedRatchetFiles.size > 0) {
    ratchetViolations.push(
      ...checkRatchetIntegrity(rootDir, baseRef, {
        changedFiles: touchedRatchetFiles,
        readFile: readEffectiveFile,
      }),
    );
  }

  return {
    ok:
      astResult.regressions.length === 0 &&
      migrationViolations.length === 0 &&
      ratchetViolations.length === 0,
    scannedFiles: astResult.scannedFiles,
    checkedMigrations: hasMigrationChanges,
    checkedRatchet: touchedRatchetFiles.size > 0,
    regressions: astResult.regressions,
    migrationViolations,
    ratchetViolations,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
