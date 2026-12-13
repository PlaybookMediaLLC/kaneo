#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gitExec, resolveBaseRef } from "../guardrails/git-utils.mjs";
import {
  checkCodeowners,
  checkSubAgentContracts,
  checkWorkflowFiles,
} from "./integrity-workflows.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PROTECTED_PREFIXES = [
  "tests/verification/",
  "scripts/verification/",
  "scripts/guardrails/",
];
function resolveMergeBase(rootDir, ref) {
  if (!ref) return null;
  try {
    const base = gitExec(rootDir, ["merge-base", ref, "HEAD"]).trim();
    return base || ref;
  } catch {
    return ref;
  }
}

function readGitFile(rootDir, ref, relPath) {
  if (!ref) return null;
  try {
    return gitExec(rootDir, ["show", `${ref}:${relPath}`]);
  } catch {
    /* absent at base */ return null;
  }
}

function parseJsonSafe(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    /* invalid JSON */ return null;
  }
}

function readJsonSafe(absPath) {
  return existsSync(absPath)
    ? parseJsonSafe(readFileSync(absPath, "utf8"))
    : null;
}

function hasHeadingLine(text, heading) {
  const target = heading.trim();
  return text.split(/\r?\n/).some((line) => line.trim() === target);
}

function checkAppendedSection(fullText, appendedText, baseline, violations) {
  const reqHeading = baseline.requiredAppendedSectionHeading;
  if (!hasHeadingLine(appendedText, reqHeading)) {
    violations.push(
      `AGENTS.md is missing mandatory appended heading "${reqHeading}".`,
    );
  }
  const idx = fullText.indexOf(reqHeading);
  const scope = idx >= 0 ? fullText.slice(idx) : appendedText;
  for (const sub of baseline.requiredAppendedSubheadings ?? []) {
    if (!hasHeadingLine(scope, sub))
      violations.push(
        `AGENTS.md appended section is missing subheading "${sub}".`,
      );
  }
  for (const ref of baseline.requiredAppendedReferences ?? []) {
    if (!scope.includes(ref))
      violations.push(
        `AGENTS.md appended section is missing reference "${ref}".`,
      );
  }
}

export function checkAgentsMdIntegrity(rootDir = ROOT) {
  const violations = [];
  const baseline = readJsonSafe(
    join(rootDir, "verification/agents-md-baseline.json"),
  );
  if (!baseline)
    return {
      ok: false,
      violations: ["Missing/invalid verification/agents-md-baseline.json."],
      warnings: [],
    };
  const agentsPath = join(rootDir, "AGENTS.md");
  if (!existsSync(agentsPath))
    return { ok: false, violations: ["AGENTS.md is missing."], warnings: [] };

  const buf = readFileSync(agentsPath);
  const prefixLen = baseline.preservedPrefixByteLength;
  if (buf.byteLength < prefixLen) {
    violations.push(
      `AGENTS.md truncated (${buf.byteLength} < ${prefixLen} preserved bytes).`,
    );
  } else {
    const hash = createHash("sha256")
      .update(buf.subarray(0, prefixLen))
      .digest("hex");
    if (hash !== baseline.preservedPrefixSha256) {
      violations.push(
        "Pre-existing AGENTS.md instructions were altered or deleted (prefix SHA-256 mismatch).",
      );
    }
  }
  const fullText = buf.toString("utf8");
  for (const heading of baseline.requiredExistingHeadings ?? []) {
    if (!hasHeadingLine(fullText, heading)) {
      violations.push(
        `AGENTS.md is missing required pre-existing heading "${heading}".`,
      );
    }
  }
  const appended =
    buf.byteLength >= prefixLen ? buf.subarray(prefixLen).toString("utf8") : "";
  checkAppendedSection(fullText, appended, baseline, violations);
  checkSubAgentContracts(rootDir, violations);
  return { ok: violations.length === 0, violations, warnings: [] };
}

function collectGpTestPaths(gp) {
  const paths = new Set();
  for (const list of Object.values(gp?.tests ?? {})) {
    if (Array.isArray(list)) list.forEach((p) => paths.add(p));
  }
  return paths;
}

function compareIdRegistry(relPath, baseArr, headArr, violations) {
  const headById = new Map((headArr ?? []).map((item) => [item.id, item]));
  for (const baseItem of baseArr ?? []) {
    if (!headById.has(baseItem.id))
      violations.push(`${relPath} removed registered entry "${baseItem.id}".`);
  }
  return headById;
}

function compareGoldenPaths(baseData, headData, violations) {
  const relPath = "verification/golden-paths.json";
  const headById = compareIdRegistry(
    relPath,
    baseData.goldenPaths,
    headData.goldenPaths,
    violations,
  );
  for (const baseGp of baseData.goldenPaths ?? []) {
    const headGp = headById.get(baseGp.id);
    if (!headGp) continue;
    const headTests = collectGpTestPaths(headGp);
    for (const testPath of collectGpTestPaths(baseGp)) {
      if (!headTests.has(testPath)) {
        violations.push(
          `${relPath} removed test "${testPath}" from golden path "${baseGp.id}".`,
        );
      }
    }
  }
}

function compareMutationConfig(baseData, headData, violations) {
  const relPath = "verification/mutation-config.json";
  if (
    typeof baseData.minOverallScore === "number" &&
    (typeof headData.minOverallScore !== "number" ||
      headData.minOverallScore < baseData.minOverallScore)
  ) {
    violations.push(
      `${relPath} lowered minOverallScore (${baseData.minOverallScore} -> ${headData.minOverallScore}).`,
    );
  }
  const headById = compareIdRegistry(
    relPath,
    baseData.targets,
    headData.targets,
    violations,
  );
  for (const baseTarget of baseData.targets ?? []) {
    const headTarget = headById.get(baseTarget.id);
    if (!headTarget || typeof baseTarget.minScore !== "number") continue;
    if (
      typeof headTarget.minScore !== "number" ||
      headTarget.minScore < baseTarget.minScore
    ) {
      violations.push(
        `${relPath} lowered minScore for "${baseTarget.id}" (${baseTarget.minScore} -> ${headTarget.minScore}).`,
      );
    }
  }
}

export function checkRegistryWeakening(rootDir = ROOT, baseRef = null) {
  const violations = [];
  if (!baseRef) {
    if (process.env.CI === "true") {
      violations.push(
        "Cannot verify registry non-weakening in CI without a git baseRef.",
      );
    }
    return { ok: violations.length === 0, violations, warnings: [] };
  }
  const compareRef = resolveMergeBase(rootDir, baseRef);
  const specs = [
    ["verification/golden-paths.json", compareGoldenPaths],
    [
      "verification/invariants.json",
      (b, h, v) =>
        compareIdRegistry(
          "verification/invariants.json",
          b.invariants,
          h.invariants,
          v,
        ),
    ],
    [
      "verification/spec-map.json",
      (b, h, v) =>
        compareIdRegistry(
          "verification/spec-map.json",
          b.mappings,
          h.mappings,
          v,
        ),
    ],
    [
      "verification/incidents.json",
      (b, h, v) =>
        compareIdRegistry(
          "verification/incidents.json",
          b.incidents,
          h.incidents,
          v,
        ),
    ],
    ["verification/mutation-config.json", compareMutationConfig],
  ];
  for (const [relPath, compare] of specs) {
    const baseRaw = readGitFile(rootDir, compareRef, relPath);
    if (baseRaw == null) continue;
    const baseData = parseJsonSafe(baseRaw);
    if (!baseData) continue;
    const headData = readJsonSafe(join(rootDir, relPath));
    if (!headData)
      violations.push(`${relPath} was deleted or is invalid JSON.`);
    else compare(baseData, headData, violations);
  }
  return { ok: violations.length === 0, violations, warnings: [] };
}

function collectRegisteredTestSet(rootDir) {
  const gpReg = readJsonSafe(join(rootDir, "verification/golden-paths.json"));
  const set = new Set();
  for (const gp of gpReg?.goldenPaths ?? []) {
    for (const p of collectGpTestPaths(gp)) set.add(p);
  }
  return set;
}

function collectGitDiffStatuses(rootDir, baseRef, registeredTests) {
  const deleted = new Set();
  const modified = new Set();
  const cmds = [
    ["diff", "--cached", "--name-status", "--no-renames"],
    ["diff", "--name-status", "--no-renames"],
  ];
  if (baseRef)
    cmds.unshift([
      "diff",
      "--name-status",
      "--no-renames",
      `${baseRef}...HEAD`,
    ]);
  for (const args of cmds) {
    try {
      for (const line of gitExec(rootDir, args).split("\n")) {
        const [status, filePath] = line.trim().split("\t");
        const isProtected =
          filePath &&
          (PROTECTED_PREFIXES.some((p) => filePath.startsWith(p)) ||
            registeredTests.has(filePath));
        if (!isProtected) continue;
        if (status === "D") deleted.add(filePath);
        else if (status === "M") modified.add(filePath);
      }
    } catch {
      // Ignore unavailable git refs.
    }
  }
  return { deleted, modified };
}

function countTestRigor(text) {
  return {
    tests: (text.match(/\b(?:test|it)\s*\(/g) ?? []).length,
    asserts: (text.match(/\b(?:expect|assert\.)/g) ?? []).length,
  };
}

function checkSingleModifiedTest(rootDir, compareRef, filePath, results) {
  const absPath = join(rootDir, filePath);
  if (!existsSync(absPath) || !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(filePath))
    return;
  const baseText = readGitFile(rootDir, compareRef, filePath);
  if (baseText == null) return;
  const headText = readFileSync(absPath, "utf8");
  const base = countTestRigor(baseText);
  const head = countTestRigor(headText);
  if (head.tests >= base.tests && head.asserts >= base.asserts) return;
  const msg = `${filePath} reduced test rigor (tests: ${base.tests} -> ${head.tests}, assertions: ${base.asserts} -> ${head.asserts}).`;
  results.violations.push(msg);
}

export function checkTestAndCiIntegrity(rootDir = ROOT, baseRef = null) {
  const results = { violations: [], warnings: [] };
  const { deleted, modified } = collectGitDiffStatuses(
    rootDir,
    baseRef,
    collectRegisteredTestSet(rootDir),
  );
  for (const filePath of deleted) {
    if (!existsSync(join(rootDir, filePath))) {
      results.violations.push(
        `Protected verification/guardrail file was deleted: "${filePath}".`,
      );
    }
  }
  const compareRef = baseRef ? resolveMergeBase(rootDir, baseRef) : "HEAD";
  for (const filePath of modified)
    checkSingleModifiedTest(rootDir, compareRef, filePath, results);
  checkWorkflowFiles(rootDir, results.violations);
  checkCodeowners(rootDir, compareRef, readGitFile, results.violations);
  return { ok: results.violations.length === 0, ...results };
}

export function checkVerificationIntegrity({ rootDir = ROOT, baseRef } = {}) {
  const resolvedBase =
    baseRef !== undefined ? baseRef : resolveBaseRef(rootDir);
  const agentsMd = checkAgentsMdIntegrity(rootDir);
  const registries = checkRegistryWeakening(rootDir, resolvedBase);
  const testAndCi = checkTestAndCiIntegrity(rootDir, resolvedBase);
  const violations = [
    ...agentsMd.violations,
    ...registries.violations,
    ...testAndCi.violations,
  ];
  const warnings = [
    ...agentsMd.warnings,
    ...registries.warnings,
    ...testAndCi.warnings,
  ];
  return {
    ok: violations.length === 0,
    timestamp: new Date().toISOString(),
    baseRef: resolvedBase,
    violations,
    warnings,
    checks: { agentsMd, registries, testAndCi },
  };
}

function main() {
  const argv = process.argv.slice(2);
  const baseIdx = argv.indexOf("--base");
  const baseRef =
    baseIdx >= 0 && argv[baseIdx + 1] ? argv[baseIdx + 1] : undefined;
  const json = argv.includes("--json");
  const result = checkVerificationIntegrity({ rootDir: ROOT, baseRef });
  const cacheDir = join(ROOT, ".cache/verification");
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "integrity-report.json"),
    `${JSON.stringify(result, null, 2)}\n`,
    "utf8",
  );
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log(
      `✓ Verification integrity guard passed (${result.warnings.length} warning(s))`,
    );
  } else {
    console.error(
      `✗ Verification integrity guard failed (${result.violations.length} violation(s)):`,
    );
    for (const v of result.violations) console.error(`  - ${v}`);
  }
  if (!json) result.warnings.forEach((w) => console.warn(`  ! ${w}`));
  if (!result.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
