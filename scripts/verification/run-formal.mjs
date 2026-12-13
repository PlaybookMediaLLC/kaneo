#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkModel } from "./model-checker.mjs";
import { resolveTlaJarPath, runTlcOnSpec } from "./tlc-runner.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const FORMAL_MODEL_FILES = [
  "verification/formal/billing-subscription.model.mjs",
  "verification/formal/instance-admin-safety.model.mjs",
  "verification/formal/quills-job-worker-lease.model.mjs",
  "verification/formal/workspace-ownership-transfer.model.mjs",
  "verification/formal/label-pending-deletion.model.mjs",
  "verification/formal/ws-revocation-propagation.model.mjs",
  "verification/formal/mcp-oauth-pkce.model.mjs",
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

function verifyTlaArtifacts(model, rootDir, tlcJarPath) {
  const specExists = Boolean(
    model.tlaSpec && existsSync(join(rootDir, model.tlaSpec)),
  );
  const cfgExists = Boolean(
    model.tlaConfig && existsSync(join(rootDir, model.tlaConfig)),
  );
  const tlc =
    tlcJarPath && specExists && cfgExists
      ? runTlcOnSpec(rootDir, model.tlaSpec, model.tlaConfig, tlcJarPath)
      : { executed: false, ok: process.env.REQUIRE_TLC !== "1", error: null };
  return {
    tlaSpec: model.tlaSpec,
    tlaConfig: model.tlaConfig,
    specExists,
    cfgExists,
    tlc,
  };
}

function evaluatePositive(model, rootDir, tlcJarPath) {
  const result = checkModel(model);
  const tla = verifyTlaArtifacts(model, rootDir, tlcJarPath);
  const tlcOk = tla.tlc.executed ? tla.tlc.ok : process.env.REQUIRE_TLC !== "1";
  const passed = result.ok && tla.specExists && tla.cfgExists && tlcOk;
  return {
    kind: "positive",
    passed,
    ...result,
    tla,
  };
}

function evaluateNegative(model, rootDir) {
  const result = checkModel(model);
  const tla = verifyTlaArtifacts(model, rootDir, null);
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

  const tlcJarPath =
    options.runTlc === false ? null : resolveTlaJarPath(rootDir);
  const positiveResults = posList.map((m) =>
    evaluatePositive(m, rootDir, tlcJarPath),
  );
  const negativeResults = negList.map((m) => evaluateNegative(m, rootDir));
  const allResults = [...positiveResults, ...negativeResults];
  const ok = allResults.every((r) => r.passed);

  const report = {
    generatedAt: new Date().toISOString(),
    ok,
    tlcExecuted: positiveResults.some((r) => r.tla?.tlc?.executed),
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
      tlcDistinctStates: positiveResults.reduce(
        (acc, r) => acc + (r.tla?.tlc?.distinctStates ?? 0),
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

function printPositiveEntry(r) {
  const tag = r.passed ? "PASS" : "FAIL";
  const tlc = r.tla?.tlc;
  const tlcNote = tlc?.executed
    ? ` | TLC ${tlc.ok ? "PASS" : "FAIL"} (${tlc.distinctStates} distinct)`
    : "";
  process.stdout.write(
    `[POS ${tag}] ${r.name}: ${r.statesExplored} states, ${r.transitionsExplored} transitions (${r.durationMs}ms)${tlcNote}\n`,
  );
  if (tlc?.executed && !tlc.ok && tlc.error) {
    process.stdout.write(`  ! TLC error: ${tlc.error}\n`);
  }
  for (const v of r.violations) {
    process.stdout.write(`  ! Unexpected ${v.kind} violation: ${v.property}\n`);
  }
}

function printNegativeEntry(r) {
  const tag = r.passed ? "PASS" : "FAIL";
  const status = r.matchedExpectedViolation
    ? `caught expected ${r.expectedViolation} (trace len ${r.counterexampleLength})`
    : `MISSED expected ${r.expectedViolation}`;
  process.stdout.write(
    `[NEG ${tag}] ${r.name}: ${status} (${r.statesExplored} states, ${r.durationMs}ms)\n`,
  );
  const match = r.violations.find((v) => v.property === r.expectedViolation);
  for (const step of match?.trace ?? []) {
    process.stdout.write(`${formatTraceStep(step)}\n`);
  }
}

function printHumanReport(report) {
  process.stdout.write("Kaneo Formal Verification Report\n");
  process.stdout.write("================================\n");
  for (const r of report.positive) printPositiveEntry(r);
  for (const r of report.negative) printNegativeEntry(r);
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
