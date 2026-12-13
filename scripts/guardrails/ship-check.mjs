#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const FAST_STEPS = [
  {
    name: "Static guardrails (changed)",
    cmd: "node",
    args: ["scripts/guardrails/run.mjs", "--changed"],
  },
  {
    name: "Guardrails unit tests",
    cmd: "node",
    args: ["--test", "scripts/guardrails/guardrails.test.mjs"],
  },
  {
    name: "Vite+ lint & formatting",
    cmd: "pnpm",
    args: ["lint"],
  },
];

const PR_EXTRA_STEPS = [
  {
    name: "Golden path & formal verification",
    cmd: "pnpm",
    args: ["verify:golden-paths"],
  },
  { name: "Locale i18n parity", cmd: "pnpm", args: ["i18n:check"] },
  { name: "OpenAPI contract parity", cmd: "pnpm", args: ["openapi:check"] },
  { name: "Branding checks", cmd: "pnpm", args: ["branding:check"] },
  {
    name: "Monorepo typecheck",
    cmd: "pnpm",
    args: ["exec", "vp", "run", "-r", "--concurrency-limit", "1", "typecheck"],
    env: { GOMEMLIMIT: "24GiB" },
  },
  { name: "Monorepo unit tests", cmd: "pnpm", args: ["test"] },
  {
    name: "Dependency security regressions",
    cmd: "pnpm",
    args: ["test:security:dependencies"],
  },
  { name: "Build monorepo", cmd: "pnpm", args: ["build"] },
  {
    name: "Web & widget bundle speed budgets",
    cmd: "node",
    args: ["scripts/guardrails/check-bundle-budgets.mjs"],
  },
];

const DB_PERF_STEPS = [
  {
    name: "PostgreSQL query performance & EXPLAIN budgets",
    cmd: "pnpm",
    args: ["perf:queries"],
  },
  {
    name: "API latency & concurrent burst budgets",
    cmd: "pnpm",
    args: ["perf:api"],
  },
];

const E2E_STEPS = [
  {
    name: "Chromium E2E & frontend speed suite",
    cmd: "pnpm",
    args: ["test:e2e"],
  },
];

export function buildPlan({ profile, withDb, withE2e }) {
  if (profile === "fast") return [...FAST_STEPS];
  const steps = [...FAST_STEPS, ...PR_EXTRA_STEPS];
  if (withDb || profile === "full") steps.push(...DB_PERF_STEPS);
  if (withE2e || profile === "full") steps.push(...E2E_STEPS);
  return steps;
}

function parseArgs(argv) {
  let profile = "pr";
  let withDb = Boolean(process.env.DATABASE_URL);
  let withE2e = false;
  for (const arg of argv) {
    if (arg.startsWith("--profile=")) profile = arg.slice("--profile=".length);
    else if (arg === "--with-db") withDb = true;
    else if (arg === "--no-db") withDb = false;
    else if (arg === "--with-e2e") withE2e = true;
  }
  if (!["fast", "pr", "full"].includes(profile)) {
    throw new Error(
      `Invalid profile "${profile}". Expected fast, pr, or full.`,
    );
  }
  return { profile, withDb, withE2e };
}

function runStep(step) {
  const startedAt = Date.now();
  console.log(`\n==> ${step.name}`);
  const result = spawnSync(step.cmd, step.args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...step.env },
  });
  const durationMs = Date.now() - startedAt;
  const ok = result.status === 0;
  console.log(
    `${ok ? "✓" : "✗"} ${step.name} (${(durationMs / 1000).toFixed(1)}s)`,
  );
  return {
    name: step.name,
    command: `${step.cmd} ${step.args.join(" ")}`,
    ok,
    exitCode: result.status ?? 1,
    durationMs,
  };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const steps = buildPlan(options);
  const startedAt = Date.now();
  const results = [];
  let failed = false;

  for (const step of steps) {
    const outcome = runStep(step);
    results.push(outcome);
    if (!outcome.ok) {
      failed = true;
      break;
    }
  }

  const reportDir = join(ROOT, ".cache/guardrails");
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(
    join(reportDir, "ship-check-latest.json"),
    `${JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        profile: options.profile,
        ok: !failed,
        totalDurationMs: Date.now() - startedAt,
        steps: results,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  if (failed) {
    console.error(
      "\n✗ ship-check failed. Fix the failing gate above before shipping.",
    );
    process.exit(1);
  }
  console.log(
    `\n✓ ship-check (${options.profile}) passed all ${results.length} gate(s) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
