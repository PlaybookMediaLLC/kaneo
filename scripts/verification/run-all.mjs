#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const VERIFICATION_STEPS = [
  {
    id: "validate-registries",
    name: "Registry validation",
    script: "scripts/verification/validate-registries.mjs",
    acceptsBase: false,
  },
  {
    id: "formal-verification",
    name: "Formal verification",
    script: "scripts/verification/run-formal.mjs",
    acceptsBase: false,
  },
  {
    id: "architecture-check",
    name: "Architectural law enforcement",
    script: "scripts/verification/architecture-check.mjs",
    acceptsBase: false,
  },
  {
    id: "verification-integrity",
    name: "Verification integrity guard",
    script: "scripts/verification/check-integrity.mjs",
    acceptsBase: true,
  },
  {
    id: "change-impact",
    name: "Change-impact analysis",
    script: "scripts/verification/change-impact.mjs",
    acceptsBase: true,
  },
  {
    id: "quality-dashboard",
    name: "Engineering quality dashboard generation",
    script: "scripts/verification/quality-dashboard.mjs",
    acceptsBase: false,
  },
];

function runStep(rootDir, step, baseRef) {
  const absScript = join(rootDir, step.script);
  const started = performance.now();
  if (!existsSync(absScript)) {
    return {
      id: step.id,
      name: step.name,
      script: step.script,
      ok: false,
      exitCode: 127,
      durationMs: 0,
      stdout: "",
      stderr: `Verification script not found: ${step.script}`,
    };
  }
  const args = [absScript];
  if (step.acceptsBase && baseRef) {
    args.push("--base", baseRef);
  }
  const proc = spawnSync(process.execPath, args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: "pipe",
  });
  return {
    id: step.id,
    name: step.name,
    script: step.script,
    ok: !proc.error && proc.status === 0,
    exitCode: proc.status ?? 1,
    durationMs: Number((performance.now() - started).toFixed(1)),
    stdout: (proc.stdout ?? "").trim(),
    stderr: (proc.stderr ?? proc.error?.message ?? "").trim(),
  };
}

export function runAllVerification({ rootDir = ROOT, baseRef = null } = {}) {
  const startedAt = performance.now();
  const steps = VERIFICATION_STEPS.map((step) =>
    runStep(rootDir, step, baseRef),
  );
  const ok = steps.every((s) => s.ok);
  const report = {
    ok,
    timestamp: new Date().toISOString(),
    baseRef,
    durationMs: Number((performance.now() - startedAt).toFixed(1)),
    passedCount: steps.filter((s) => s.ok).length,
    failedCount: steps.filter((s) => !s.ok).length,
    steps: steps.map(({ stdout: _out, stderr, ...rest }) => ({
      ...rest,
      errorSummary: rest.ok ? null : stderr.slice(-500),
    })),
  };
  const cacheDir = join(rootDir, ".cache/verification");
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "golden-path-run.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  return { report, rawSteps: steps };
}

function parseCliArgs(argv) {
  const opts = { baseRef: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--json") opts.json = true;
    else if (argv[i] === "--base" && argv[i + 1]) {
      opts.baseRef = argv[i + 1];
      i += 1;
    }
  }
  return opts;
}

function printSummary(report, rawSteps) {
  for (const step of rawSteps) {
    const icon = step.ok ? "✓" : "✗";
    console.log(`${icon} ${step.name} (${step.durationMs}ms)`);
    if (step.stdout) console.log(step.stdout);
    if (step.stderr) console.error(step.stderr);
  }
  const finalIcon = report.ok ? "✓" : "✗";
  console.log(
    `${finalIcon} Golden Path verification ${report.ok ? "passed" : "failed"} (${report.passedCount}/${report.steps.length} steps, ${report.durationMs}ms)`,
  );
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const { report, rawSteps } = runAllVerification({
    rootDir: ROOT,
    baseRef: opts.baseRef,
  });
  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printSummary(report, rawSteps);
  }
  if (!report.ok) process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
