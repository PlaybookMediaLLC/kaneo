#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkModel } from "./model-checker.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const FORMAL_MODEL_FILES = [
  "verification/formal/billing-subscription.model.mjs",
  "verification/formal/instance-admin-safety.model.mjs",
  "verification/formal/quills-job-worker-lease.model.mjs",
  "verification/formal/workspace-ownership-transfer.model.mjs",
  "verification/formal/label-pending-deletion.model.mjs",
];

export async function loadFormalModels(rootDir = ROOT) {
  const positive = [];
  const negative = [];
  for (const relPath of FORMAL_MODEL_FILES) {
    const absPath = join(rootDir, relPath);
    const mod = await import(pathToFileURL(absPath).href);
    positive.push({
      ...mod.positiveModel,
      sourceFile: relPath,
      kind: "positive",
    });
    negative.push({
      ...mod.negativeModel,
      sourceFile: relPath,
      kind: "negative",
    });
  }
  return { positive, negative };
}

function parseArgs(argv) {
  const options = { json: false, model: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      options.json = true;
    } else if (arg === "--model" && argv[i + 1]) {
      options.model = argv[i + 1];
      i += 1;
    }
  }
  return options;
}

function verifyTlaArtifacts(model, rootDir) {
  const specExists = Boolean(
    model.tlaSpec && existsSync(join(rootDir, model.tlaSpec)),
  );
  const cfgExists = Boolean(
    model.tlaConfig && existsSync(join(rootDir, model.tlaConfig)),
  );
  return {
    tlaSpec: model.tlaSpec,
    tlaConfig: model.tlaConfig,
    specExists,
    cfgExists,
  };
}

function evaluatePositive(model, rootDir) {
  const result = checkModel(model);
  const tla = verifyTlaArtifacts(model, rootDir);
  const passed = result.ok && tla.specExists && tla.cfgExists;
  return {
    kind: "positive",
    passed,
    ...result,
    tla,
  };
}

function evaluateNegative(model, rootDir) {
  const result = checkModel(model);
  const tla = verifyTlaArtifacts(model, rootDir);
  const matchedViolation = result.violations.find(
    (v) => v.kind === "invariant" && v.property === model.expectedViolation,
  );
  const passed =
    !result.ok && Boolean(matchedViolation) && tla.specExists && tla.cfgExists;
  return {
    kind: "negative",
    passed,
    expectedViolation: model.expectedViolation,
    defectDescription: model.defectDescription,
    matchedExpectedViolation: Boolean(matchedViolation),
    counterexampleLength: matchedViolation ? matchedViolation.trace.length : 0,
    ...result,
    tla,
  };
}

function filterModels(models, filterName) {
  if (!filterName) return models;
  return models.filter((m) => {
    const base = m.sourceFile
      ?.replace(/^.*\//, "")
      .replace(/\.model\.mjs$/, "");
    return (
      m.name === filterName ||
      m.name.startsWith(`${filterName}-`) ||
      base === filterName
    );
  });
}

export async function runFormalSuite(options = {}) {
  const rootDir = options.rootDir ?? ROOT;
  const loaded = await loadFormalModels(rootDir);
  const posList = filterModels(loaded.positive, options.model ?? null);
  const negList = filterModels(loaded.negative, options.model ?? null);

  if (options.model && posList.length === 0 && negList.length === 0) {
    throw new Error(`No formal model matched filter: ${options.model}`);
  }

  const positiveResults = posList.map((m) => evaluatePositive(m, rootDir));
  const negativeResults = negList.map((m) => evaluateNegative(m, rootDir));
  const allResults = [...positiveResults, ...negativeResults];
  const ok = allResults.every((r) => r.passed);

  const report = {
    generatedAt: new Date().toISOString(),
    ok,
    summary: {
      totalModels: allResults.length,
      positiveTotal: positiveResults.length,
      positivePassed: positiveResults.filter((r) => r.passed).length,
      negativeTotal: negativeResults.length,
      negativePassed: negativeResults.filter((r) => r.passed).length,
      totalStatesExplored: allResults.reduce(
        (acc, r) => acc + r.statesExplored,
        0,
      ),
      totalTransitionsExplored: allResults.reduce(
        (acc, r) => acc + r.transitionsExplored,
        0,
      ),
    },
    positive: positiveResults,
    negative: negativeResults,
  };

  if (options.writeReport !== false) {
    const outDir = join(rootDir, ".cache/verification");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      join(outDir, "formal-report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
      "utf8",
    );
  }
  return report;
}

function formatTraceStep(step) {
  return `    [${step.step}] ${step.action}`;
}

function printHumanReport(report) {
  process.stdout.write("Kaneo Formal Verification Report\n");
  process.stdout.write("================================\n");
  for (const r of report.positive) {
    const tag = r.passed ? "PASS" : "FAIL";
    process.stdout.write(
      `[POS ${tag}] ${r.name}: ${r.statesExplored} states, ${r.transitionsExplored} transitions (${r.durationMs}ms)\n`,
    );
    for (const v of r.violations) {
      process.stdout.write(
        `  ! Unexpected ${v.kind} violation: ${v.property}\n`,
      );
    }
  }
  for (const r of report.negative) {
    const tag = r.passed ? "PASS" : "FAIL";
    const status = r.matchedExpectedViolation
      ? `caught expected ${r.expectedViolation} (trace len ${r.counterexampleLength})`
      : `MISSED expected ${r.expectedViolation}`;
    process.stdout.write(
      `[NEG ${tag}] ${r.name}: ${status} (${r.statesExplored} states, ${r.durationMs}ms)\n`,
    );
    const match = r.violations.find((v) => v.property === r.expectedViolation);
    if (match) {
      for (const step of match.trace) {
        process.stdout.write(`${formatTraceStep(step)}\n`);
      }
    }
  }
  const s = report.summary;
  process.stdout.write(
    `\nSummary: ${s.positivePassed}/${s.positiveTotal} positive passed, ${s.negativePassed}/${s.negativeTotal} negative counterexamples verified (${s.totalStatesExplored} states, ${s.totalTransitionsExplored} transitions).\n`,
  );
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const report = await runFormalSuite(options);
  if (options.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    printHumanReport(report);
  }
  if (!report.ok) process.exit(1);
}

const isEntry =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntry) {
  main().catch((err) => {
    process.stderr.write(
      `Formal verification runner error: ${err instanceof Error ? err.message : String(err)}\n`,
    );
    process.exit(1);
  });
}
