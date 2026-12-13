#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  DEFAULT_MAX_PER_TARGET,
  generateMutations,
} from "./mutation-operators.mjs";

export { generateMutations };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MUTANT_TIMEOUT_MS = 20_000;

let activeMutation = null;

function restoreActiveMutation() {
  if (!activeMutation) return;
  const { absPath, originalSource } = activeMutation;
  activeMutation = null;
  try {
    writeFileSync(absPath, originalSource, "utf8");
  } catch {
    // Best-effort restore during termination.
  }
}

function handleTerminationSignal(signal) {
  restoreActiveMutation();
  process.exit(signal === "SIGINT" ? 130 : 143);
}

function runTestCommand(rootDir, testCommand) {
  const [cmd, ...args] = testCommand;
  const { NODE_TEST_CONTEXT: _omit, ...env } = process.env;
  const proc = spawnSync(cmd, args, {
    cwd: rootDir,
    env,
    encoding: "utf8",
    timeout: MUTANT_TIMEOUT_MS,
    stdio: "pipe",
  });
  return { passed: !proc.error && proc.status === 0, status: proc.status };
}

function makeTargetFailure(target, error) {
  return {
    id: target.id,
    file: target.file,
    goldenPath: target.goldenPath,
    minScore: target.minScore,
    ok: false,
    baselineOk: false,
    error,
    total: 0,
    killed: 0,
    survived: 0,
    score: 0,
    survivors: [],
  };
}

function executeMutant(rootDir, absPath, originalSource, mutant, testCommand) {
  activeMutation = { absPath, originalSource };
  try {
    writeFileSync(absPath, mutant.mutatedSource, "utf8");
    return runTestCommand(rootDir, testCommand).passed;
  } finally {
    restoreActiveMutation();
  }
}

function runSingleTarget(rootDir, target, maxPerTarget) {
  const absPath = join(rootDir, target.file);
  if (!existsSync(absPath))
    return makeTargetFailure(target, `Target file not found: ${target.file}`);
  const baseline = runTestCommand(rootDir, target.testCommand);
  if (!baseline.passed)
    return makeTargetFailure(
      target,
      `Baseline tests failed (exit ${baseline.status})`,
    );

  const originalSource = readFileSync(absPath, "utf8");
  const mutants = generateMutations(originalSource, maxPerTarget);
  let killed = 0;
  const survivors = [];
  process.on("SIGINT", handleTerminationSignal);
  process.on("SIGTERM", handleTerminationSignal);
  try {
    for (const mutant of mutants) {
      const survived = executeMutant(
        rootDir,
        absPath,
        originalSource,
        mutant,
        target.testCommand,
      );
      if (survived)
        survivors.push({
          id: mutant.id,
          kind: mutant.kind,
          line: mutant.line,
          description: mutant.description,
        });
      else killed += 1;
    }
  } finally {
    restoreActiveMutation();
    process.off("SIGINT", handleTerminationSignal);
    process.off("SIGTERM", handleTerminationSignal);
  }
  const total = mutants.length;
  const score = total === 0 ? 100 : Number(((killed / total) * 100).toFixed(2));
  return {
    id: target.id,
    file: target.file,
    goldenPath: target.goldenPath,
    minScore: target.minScore,
    ok: score >= target.minScore,
    baselineOk: true,
    total,
    killed,
    survived: total - killed,
    score,
    survivors,
  };
}

export function runMutationSuite({
  rootDir = ROOT,
  targetId = null,
  maxPerTarget = DEFAULT_MAX_PER_TARGET,
} = {}) {
  const startedAt = performance.now();
  const config = JSON.parse(
    readFileSync(join(rootDir, "verification/mutation-config.json"), "utf8"),
  );
  const targets = targetId
    ? config.targets.filter((t) => t.id === targetId)
    : config.targets;
  if (targets.length === 0)
    throw new Error(`Unknown mutation target "${targetId}".`);

  const results = targets.map((t) => runSingleTarget(rootDir, t, maxPerTarget));
  const totalMutants = results.reduce((sum, r) => sum + r.total, 0);
  const totalKilled = results.reduce((sum, r) => sum + r.killed, 0);
  const anyBaselineFailed = results.some((r) => !r.baselineOk);
  const overallScore = anyBaselineFailed
    ? 0
    : totalMutants === 0
      ? 100
      : Number(((totalKilled / totalMutants) * 100).toFixed(2));
  const ok =
    !anyBaselineFailed &&
    results.every((r) => r.ok) &&
    overallScore >= config.minOverallScore;
  const report = {
    ok,
    timestamp: new Date().toISOString(),
    durationMs: Number((performance.now() - startedAt).toFixed(1)),
    minOverallScore: config.minOverallScore,
    overallScore,
    totalMutants,
    totalKilled,
    totalSurvived: totalMutants - totalKilled,
    targets: results,
  };
  const cacheDir = join(rootDir, ".cache/verification");
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "mutation-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  return report;
}

function parseCliArgs(argv) {
  const opts = {
    targetId: null,
    maxPerTarget: DEFAULT_MAX_PER_TARGET,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--json") opts.json = true;
    else if (argv[i] === "--target" && argv[i + 1]) opts.targetId = argv[++i];
    else if (argv[i] === "--max-per-target" && argv[i + 1])
      opts.maxPerTarget = Number(argv[++i]) || DEFAULT_MAX_PER_TARGET;
  }
  return opts;
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const report = runMutationSuite({
    rootDir: ROOT,
    targetId: opts.targetId,
    maxPerTarget: opts.maxPerTarget,
  });
  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `${report.ok ? "✓" : "✗"} Mutation testing: ${report.overallScore}% overall (${report.totalKilled}/${report.totalMutants} killed, threshold ${report.minOverallScore}%)`,
    );
    for (const t of report.targets) {
      console.log(
        `  ${t.ok ? "✓" : "✗"} ${t.id}: ${t.score}% (${t.killed}/${t.total}, min ${t.minScore}%)`,
      );
    }
  }
  if (!report.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
