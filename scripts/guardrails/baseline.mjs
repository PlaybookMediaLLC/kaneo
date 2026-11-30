import { existsSync, readFileSync, writeFileSync } from "node:fs";

const STRUCTURAL_RULES = new Set([
  "max-file-lines",
  "max-function-lines",
  "max-cyclomatic-complexity",
  "max-nesting-depth",
  "max-params",
]);

export function findingFingerprint(finding) {
  // For structural rules, key by rule+file+symbol; for line-level patterns,
  // key by rule+file so benign line shifts do not churn the baseline while any
  // increase in occurrences inside the file still fails immediately.
  if (STRUCTURAL_RULES.has(finding.rule)) {
    return `${finding.rule}::${finding.file}::${finding.symbol}`;
  }
  return `${finding.rule}::${finding.file}`;
}

export function countFindings(findings) {
  const counts = {};
  for (const finding of findings) {
    const key = findingFingerprint(finding);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function loadBaseline(baselinePath) {
  if (!existsSync(baselinePath)) {
    return { version: 1, entries: {} };
  }
  const parsed = JSON.parse(readFileSync(baselinePath, "utf8"));
  return {
    version: parsed.version ?? 1,
    entries: parsed.entries ?? {},
  };
}

export function saveBaseline(baselinePath, findings) {
  const counts = countFindings(findings);
  const sortedEntries = Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
  );
  const payload = {
    version: 1,
    entries: sortedEntries,
  };
  writeFileSync(
    baselinePath,
    `${JSON.stringify(payload, null, "\t")}\n`,
    "utf8",
  );
  return payload;
}

export function evaluateAgainstBaseline(findings, baseline, scannedFiles) {
  const remainingBudget = { ...baseline.entries };
  const regressions = [];
  const baselined = [];

  for (const finding of findings) {
    const key = findingFingerprint(finding);
    const allowed = remainingBudget[key] ?? 0;
    if (allowed > 0) {
      remainingBudget[key] = allowed - 1;
      baselined.push(finding);
    } else {
      regressions.push(finding);
    }
  }

  const scannedSet = scannedFiles ? new Set(scannedFiles) : null;
  const currentCounts = countFindings(findings);
  const resolvedEntries = [];

  for (const [key, baselineCount] of Object.entries(baseline.entries ?? {})) {
    const file = key.split("::")[1];
    if (scannedSet && !scannedSet.has(file)) continue;
    const current = currentCounts[key] ?? 0;
    if (current < baselineCount) {
      resolvedEntries.push({ key, previous: baselineCount, current });
    }
  }

  return { regressions, baselined, resolvedEntries };
}
