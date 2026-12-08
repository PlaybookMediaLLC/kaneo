import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

const REQUIRED_CI_JOBS = [
  "quality",
  "unit",
  "integration",
  "smoke",
  "ci-result",
  "golden-path-verification",
];

const REQUIRED_CODEOWNERS = [
  "verification/",
  "scripts/verification/",
  "scripts/guardrails/",
  "AGENTS.md",
  ".github/workflows/",
  ".github/CODEOWNERS",
];

const REQUIRED_JOB_COMMANDS = {
  "golden-path-verification": "verify:golden-paths",
  quality: "guardrails",
};

function isDisabledIf(value) {
  if (value === false) return true;
  if (typeof value !== "string") return false;
  const norm = value.replace(/\s+/g, "").toLowerCase();
  return (
    norm === "false" ||
    norm === `\${{false}}` ||
    norm.includes("!true") ||
    norm.includes("1==2") ||
    norm.includes("0==1") ||
    /\bfalse&&/.test(norm)
  );
}

function isContinueOnError(value) {
  if (value === undefined || value === null || value === false) return false;
  if (typeof value === "string" && value.trim().toLowerCase() === "false")
    return false;
  return true;
}

function hasSwallowedCommand(runCmd, requiredToken) {
  return (
    runCmd.includes(requiredToken) && /\|\|\s*true\b|;\s*true\b/.test(runCmd)
  );
}

function inspectJobSteps(relPath, jobName, steps, violations) {
  if (!Array.isArray(steps)) return;
  const reqToken = REQUIRED_JOB_COMMANDS[jobName];
  let foundRequired = !reqToken;
  for (const step of steps) {
    const label = step?.name ?? step?.uses ?? "unnamed step";
    if (isDisabledIf(step?.if)) {
      violations.push(
        `${relPath} disables step "${label}" in "${jobName}" with always-false if.`,
      );
    }
    if (isContinueOnError(step?.["continue-on-error"])) {
      violations.push(
        `${relPath} weakens step "${label}" in "${jobName}" with continue-on-error.`,
      );
    }
    if (
      reqToken &&
      typeof step?.run === "string" &&
      step.run.includes(reqToken)
    ) {
      if (hasSwallowedCommand(step.run, reqToken)) {
        violations.push(
          `${relPath} swallows failure of "${reqToken}" in "${jobName}".`,
        );
      } else {
        foundRequired = true;
      }
    }
  }
  if (!foundRequired) {
    violations.push(
      `${relPath} job "${jobName}" no longer executes required command "${reqToken}".`,
    );
  }
}

function inspectWorkflowJobs(relPath, doc, requiredJobs, violations) {
  const jobs = doc?.jobs;
  if (!jobs || typeof jobs !== "object") {
    violations.push(`${relPath} has no jobs mapping.`);
    return;
  }
  for (const jobName of requiredJobs) {
    if (!(jobName in jobs))
      violations.push(`${relPath} is missing required CI job "${jobName}".`);
  }
  for (const [jobName, job] of Object.entries(jobs)) {
    if (!job || typeof job !== "object") continue;
    if (isDisabledIf(job.if)) {
      violations.push(
        `${relPath} disables job "${jobName}" with always-false if.`,
      );
    }
    if (isContinueOnError(job["continue-on-error"])) {
      violations.push(
        `${relPath} weakens job "${jobName}" with continue-on-error.`,
      );
    }
    inspectJobSteps(relPath, jobName, job.steps, violations);
  }
}

export function checkWorkflowFiles(rootDir, violations) {
  const targets = [
    [".github/workflows/ci.yml", REQUIRED_CI_JOBS],
    [".github/workflows/latency-budget.yml", ["latency-budget"]],
    [".github/workflows/quills-database.yml", ["migration-and-isolation"]],
    [".github/workflows/quills-web.yml", ["framework"]],
    [
      ".github/workflows/security-audit.yml",
      ["dependency-audit", "container-scan"],
    ],
    [".github/workflows/helm-validate.yml", []],
  ];
  for (const [relPath, reqJobs] of targets) {
    const absPath = join(rootDir, relPath);
    if (!existsSync(absPath)) {
      violations.push(`Missing required workflow file "${relPath}".`);
      continue;
    }
    try {
      inspectWorkflowJobs(
        relPath,
        parseYaml(readFileSync(absPath, "utf8")),
        reqJobs,
        violations,
      );
    } catch (error) {
      violations.push(
        `Failed to parse ${relPath}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

function extractCodeownerPatterns(text) {
  const patterns = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const token = line.split(/\s+/)[0];
    if (token) patterns.add(token.replace(/^\/+/, ""));
  }
  return patterns;
}

export function checkCodeowners(rootDir, compareRef, readGitFile, violations) {
  const relPath = ".github/CODEOWNERS";
  const absPath = join(rootDir, relPath);
  if (!existsSync(absPath)) {
    violations.push(
      "Missing .github/CODEOWNERS file protecting verification infrastructure.",
    );
    return;
  }
  const headPatterns = extractCodeownerPatterns(readFileSync(absPath, "utf8"));
  for (const reqPath of REQUIRED_CODEOWNERS) {
    const covered = [...headPatterns].some(
      (p) => p === reqPath || p === `${reqPath}*` || reqPath.startsWith(p),
    );
    if (!covered) {
      violations.push(
        `.github/CODEOWNERS does not protect required path "${reqPath}".`,
      );
    }
  }
  const baseRaw = readGitFile(rootDir, compareRef, relPath);
  if (baseRaw == null) return;
  for (const pat of extractCodeownerPatterns(baseRaw)) {
    if (!headPatterns.has(pat))
      violations.push(`.github/CODEOWNERS removed protected path "${pat}".`);
  }
}

const SUB_AGENT_CONTRACTS = [
  [
    "apps/api/AGENTS.md",
    [
      "## Hard rejection rules",
      "## Required request and query path",
      "## Evidence required before completion",
    ],
  ],
  ["apps/mobile/AGENTS.md", ["## Rules"]],
];

export function checkSubAgentContracts(rootDir, violations) {
  for (const [relPath, reqHeadings] of SUB_AGENT_CONTRACTS) {
    const subAbs = join(rootDir, relPath);
    if (!existsSync(subAbs)) {
      violations.push(`${relPath} is missing.`);
      continue;
    }
    const lines = readFileSync(subAbs, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim());
    for (const h of reqHeadings) {
      if (!lines.includes(h)) {
        violations.push(`${relPath} is missing required heading "${h}".`);
      }
    }
  }
}
