import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function gitExec(rootDir, args) {
  return execFileSync("git", args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

const FLOOR_BUDGET_PATHS = new Set([
  "apiLatency.samples",
  "apiLatency.burst.concurrency",
]);

function buildBaseRefCandidates() {
  const candidates = [];
  if (process.env.GUARDRAILS_BASE_REF) {
    candidates.push(process.env.GUARDRAILS_BASE_REF);
  }
  if (process.env.GITHUB_BASE_REF) {
    candidates.push(
      `origin/${process.env.GITHUB_BASE_REF}`,
      process.env.GITHUB_BASE_REF,
    );
  }
  if (process.env.GITHUB_EVENT_NAME === "push" && process.env.GITHUB_REF_NAME) {
    candidates.push(
      `origin/${process.env.GITHUB_REF_NAME}`,
      process.env.GITHUB_REF_NAME,
    );
  }
  candidates.push("origin/staging", "staging", "origin/main", "main");
  return candidates;
}

export function resolveBaseRef(rootDir, explicitBase = null) {
  if (explicitBase) return explicitBase;
  for (const ref of buildBaseRefCandidates()) {
    try {
      gitExec(rootDir, ["rev-parse", "--verify", "--quiet", ref]);
      return ref;
    } catch {
      // Candidate ref does not exist locally; try next.
    }
  }
  return null;
}

function readGitJson(rootDir, baseRef, relPath) {
  if (!baseRef) return null;
  try {
    const raw = gitExec(rootDir, ["show", `${baseRef}:${relPath}`]);
    return JSON.parse(raw);
  } catch {
    // File did not exist on baseRef (e.g., initial introduction of guardrails).
    return null;
  }
}

function compareBudgetArray(baseVal, headVal, path, violations) {
  for (const item of baseVal) {
    if (!headVal.includes(item)) {
      violations.push(
        `budgets.json removed required entry "${item}" from "${path}".`,
      );
    }
  }
}

function compareBudgetObject(baseVal, headVal, path, violations) {
  for (const key of Object.keys(baseVal)) {
    if (key === "$comment") continue;
    if (!(key in headVal)) {
      violations.push(`budgets.json deleted required key "${path}.${key}".`);
      continue;
    }
    compareBudgetNode(
      baseVal[key],
      headVal[key],
      path ? `${path}.${key}` : key,
      violations,
    );
  }
}

function describeJsonKind(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function compareBudgetNumber(baseVal, headVal, path, violations) {
  if (FLOOR_BUDGET_PATHS.has(path)) {
    if (headVal < baseVal) {
      violations.push(
        `budgets.json weakened floor "${path}": ${baseVal} -> ${headVal}. Increase or preserve test rigor.`,
      );
    }
    return;
  }
  if (headVal > baseVal) {
    violations.push(
      `budgets.json relaxed "${path}": ${baseVal} -> ${headVal}. Tighten budgets only; never relax to silence a failure.`,
    );
  }
}

function compareBudgetNode(baseVal, headVal, path, violations) {
  const baseKind = describeJsonKind(baseVal);
  const headKind = describeJsonKind(headVal);
  if (baseKind !== headKind) {
    violations.push(
      `budgets.json changed type of "${path}" (${baseKind} -> ${headKind}).`,
    );
    return;
  }
  if (baseKind === "number") {
    compareBudgetNumber(baseVal, headVal, path, violations);
  } else if (baseKind === "array") {
    compareBudgetArray(baseVal, headVal, path, violations);
  } else if (baseKind === "object") {
    compareBudgetObject(baseVal, headVal, path, violations);
  }
}

function readHeadJson(rootDir, relPath, readFile) {
  let raw;
  if (readFile) {
    raw = readFile(relPath);
    if (raw == null) return { missing: true, data: null, error: null };
  } else {
    const fullPath = join(rootDir, relPath);
    if (!existsSync(fullPath))
      return { missing: true, data: null, error: null };
    raw = readFileSync(fullPath, "utf8");
  }
  try {
    return { missing: false, data: JSON.parse(raw), error: null };
  } catch (error) {
    return {
      missing: false,
      data: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function checkBaselineRatchet(rootDir, baseRef, readFile, violations) {
  const relPath = "scripts/guardrails/baseline.json";
  const baseBaseline = readGitJson(rootDir, baseRef, relPath);
  if (!baseBaseline) return;
  const head = readHeadJson(rootDir, relPath, readFile);
  if (head.missing) {
    violations.push(
      "baseline.json was deleted. Never remove the guardrail ratchet baseline.",
    );
    return;
  }
  if (head.error || !head.data) {
    violations.push(
      `baseline.json is invalid JSON (${head.error ?? "empty"}).`,
    );
    return;
  }

  const baseEntries = baseBaseline.entries ?? {};
  const headEntries = head.data.entries ?? {};
  for (const [key, headCount] of Object.entries(headEntries)) {
    const baseCount = baseEntries[key] ?? 0;
    if (headCount > baseCount) {
      violations.push(
        `baseline.json increased debt for "${key}" (${baseCount} -> ${headCount}). Fix violations instead of expanding baseline.`,
      );
    }
  }
}

function checkBudgetsRatchet(rootDir, baseRef, readFile, violations) {
  const relPath = "scripts/guardrails/budgets.json";
  const baseBudgets = readGitJson(rootDir, baseRef, relPath);
  if (!baseBudgets) return;
  const head = readHeadJson(rootDir, relPath, readFile);
  if (head.missing) {
    violations.push(
      "budgets.json was deleted. Never remove guardrail performance budgets.",
    );
    return;
  }
  if (head.error || !head.data) {
    violations.push(`budgets.json is invalid JSON (${head.error ?? "empty"}).`);
    return;
  }
  compareBudgetNode(baseBudgets, head.data, "", violations);
}

export function checkRatchetIntegrity(rootDir, baseRef, options = {}) {
  const violations = [];
  if (!baseRef) return violations;

  const { changedFiles = null, readFile = null } = options;
  if (!changedFiles || changedFiles.has("scripts/guardrails/baseline.json")) {
    checkBaselineRatchet(rootDir, baseRef, readFile, violations);
  }
  if (!changedFiles || changedFiles.has("scripts/guardrails/budgets.json")) {
    checkBudgetsRatchet(rootDir, baseRef, readFile, violations);
  }
  return violations;
}
