#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const REPORT_SPECS = [
  {
    id: "registry-validation",
    label: "Registry Validation",
    relPath: ".cache/verification/registry-report.json",
  },
  {
    id: "formal-verification",
    label: "Formal Model Checking",
    relPath: ".cache/verification/formal-report.json",
  },
  {
    id: "architecture-laws",
    label: "Architectural Law Enforcement",
    relPath: ".cache/verification/architecture-report.json",
  },
  {
    id: "verification-integrity",
    label: "Verification Integrity Guard",
    relPath: ".cache/verification/integrity-report.json",
  },
  {
    id: "change-impact",
    label: "Change-Impact Analysis",
    relPath: ".cache/verification/change-impact.json",
  },
  {
    id: "mutation-testing",
    label: "AST Mutation Testing",
    relPath: ".cache/verification/mutation-report.json",
  },
  {
    id: "static-guardrails",
    label: "Static & Migration Guardrails",
    relPath: ".cache/guardrails/static-guardrails.json",
  },
  {
    id: "bundle-budgets",
    label: "Web & Widget Bundle Budgets",
    relPath: ".cache/guardrails/bundle-budgets.json",
  },
  {
    id: "query-explain",
    label: "PostgreSQL EXPLAIN & N+1 Budgets",
    relPath: ".cache/guardrails/query-explain-report.json",
  },
  {
    id: "api-latency",
    label: "API Endpoint p95 Latency Budgets",
    relPath: ".cache/guardrails/api-latency-report.json",
  },
];

const REPORT_SUMMARIZERS = {
  "formal-verification": (d) => {
    const s = d.summary ?? {};
    const models = s.totalModels ?? d.models?.length ?? d.totalModels ?? 0;
    const states = s.totalStatesExplored ?? d.totalStatesExplored ?? 0;
    return `${models} model(s), ${states} states explored`;
  },
  "mutation-testing": (d) =>
    `${d.overallScore ?? 0}% overall (${d.totalKilled ?? 0}/${d.totalMutants ?? 0} killed, min ${d.minOverallScore ?? 0}%)`,
  "static-guardrails": (d) =>
    `${d.scannedFiles ?? 0} files scanned, ${d.regressions?.length ?? 0} regressions, ${d.baselinedCount ?? 0} baselined`,
  "verification-integrity": (d) =>
    `${d.violations?.length ?? 0} violation(s), ${d.warnings?.length ?? 0} warning(s)`,
  "architecture-laws": (d) =>
    `${d.violations?.length ?? 0} violation(s), ${d.scannedFiles ?? 0} file(s) scanned`,
  "change-impact": (d) =>
    `tier ${d.tier ?? "?"}, ${d.directFiles?.length ?? d.changedFiles?.length ?? 0} changed file(s), ${d.impactedGoldenPaths?.length ?? d.affectedGoldenPaths?.length ?? 0} affected golden path(s)`,
  "registry-validation": (d) =>
    `${d.violations?.length ?? d.errors?.length ?? 0} error(s) (${d.stats?.goldenPaths ?? 0} GPs, ${d.stats?.invariants ?? 0} invariants, ${d.stats?.mountedRoutes ?? 0} routes)`,
};

function readJsonIfExists(absPath) {
  if (!existsSync(absPath)) return null;
  try {
    return JSON.parse(readFileSync(absPath, "utf8"));
  } catch {
    // Report file is malformed or mid-write.
    return null;
  }
}

function summarizeReport(id, data) {
  if (!data) return "Not executed in current workspace";
  const fn = REPORT_SUMMARIZERS[id];
  if (fn) return fn(data);
  return data.ok === false ? "Reported failures" : "Measured report present";
}

function collectMeasuredGuarantees(rootDir) {
  return REPORT_SPECS.map((spec) => {
    const data = readJsonIfExists(join(rootDir, spec.relPath));
    const status = !data ? "NOT_RUN" : data.ok === false ? "FAIL" : "PASS";
    return {
      id: spec.id,
      label: spec.label,
      reportPath: spec.relPath,
      status,
      timestamp: data?.timestamp ?? data?.generatedAt ?? null,
      summary: summarizeReport(spec.id, data),
    };
  });
}

function countGpTests(gp) {
  const unique = new Set();
  for (const list of Object.values(gp.tests ?? {})) {
    if (Array.isArray(list)) list.forEach((item) => unique.add(item));
  }
  return unique.size;
}

function summarizeBaselineDebt(baseline) {
  const entries = baseline?.entries ?? {};
  const byRule = {};
  let totalViolations = 0;
  for (const [key, count] of Object.entries(entries)) {
    const numeric = Number(count) || 0;
    totalViolations += numeric;
    const rule = key.split("::")[0] || "unknown";
    byRule[rule] = (byRule[rule] ?? 0) + numeric;
  }
  return {
    uniqueEntries: Object.keys(entries).length,
    totalViolations,
    byRule,
  };
}

function buildInferredCoverage(registries, budgets) {
  const goldenPaths = registries.goldenPaths?.goldenPaths ?? [];
  const uniqueTests = new Set();
  const goldenPathMatrix = goldenPaths.map((gp) => {
    for (const list of Object.values(gp.tests ?? {})) {
      if (Array.isArray(list)) list.forEach((t) => uniqueTests.add(t));
    }
    return {
      id: gp.id,
      criticality: gp.criticality,
      invariantsCount: gp.invariants?.length ?? 0,
      specsCount: gp.specifications?.length ?? 0,
      registeredTestsCount: countGpTests(gp),
      protectedFilesCount: gp.protectedFiles?.length ?? 0,
    };
  });
  return {
    totals: {
      goldenPaths: goldenPaths.length,
      invariants: (registries.invariants?.invariants ?? []).length,
      formalSpecs: (registries.specMap?.mappings ?? []).length,
      incidentRegressions: (registries.incidents?.incidents ?? []).length,
      mutationTargets: (registries.mutationConfig?.targets ?? []).length,
      minOverallMutationScore:
        registries.mutationConfig?.minOverallScore ?? null,
      uniqueRegisteredTestFiles: uniqueTests.size,
      sqlQueryBudgets: Object.keys(budgets?.sqlQueries ?? {}).length,
      apiLatencyBudgets: Object.keys(budgets?.apiLatency?.endpoints ?? {})
        .length,
    },
    goldenPathMatrix,
  };
}

function buildKnownLimitations(measured, baselineDebt, specMap) {
  return {
    legacyBaselinedDebt: baselineDebt,
    unexecutedLocalChecks: measured
      .filter((m) => m.status === "NOT_RUN")
      .map((m) => m.label),
    externalGovernanceLimits: [
      "GitHub branch protection rules, required status check enforcement, and admin bypass policies are configured outside git and cannot be statically verified from checkout files.",
      "PostgreSQL EXPLAIN budgets, API latency budgets, and Chromium E2E suites require live PostgreSQL/Docker services and are measured in dedicated CI or local perf runs.",
    ],
    formalModelBounds: (specMap?.mappings ?? []).map((m) => ({
      id: m.id,
      bounds: m.bounds,
      assumptions: m.assumptions,
    })),
  };
}

function renderMeasuredSection(dashboard) {
  const rows = dashboard.measuredGuarantees.map(
    (m) =>
      `| ${m.label} | **${m.status}** | ${m.timestamp ?? "—"} | ${m.summary} |`,
  );
  return [
    "# Engineering Quality Dashboard",
    "",
    `> Machine-generated at \`${dashboard.generatedAt}\`. Do not hand-edit; regenerate with \`node scripts/verification/quality-dashboard.mjs\`.`,
    "",
    "## 1. Measured Guarantees",
    "",
    "Backed strictly by executed reports in `.cache/verification/` and `.cache/guardrails/`.",
    "",
    "| Check | Status | Timestamp | Evidence |",
    "| --- | --- | --- | --- |",
    ...rows,
  ];
}

function renderCoverageSection(inferred) {
  const t = inferred.totals;
  const rows = inferred.goldenPathMatrix.map(
    (r) =>
      `| \`${r.id}\` | ${r.criticality} | ${r.protectedFilesCount} | ${r.invariantsCount} | ${r.specsCount} | ${r.registeredTestsCount} |`,
  );
  return [
    "",
    "## 2. Inferred Coverage (Registry-Mapped)",
    "",
    "Mapped from `verification/*.json`. Registered tests represent inferred coverage until directly executed in CI or locally.",
    "",
    `- **Golden Paths**: ${t.goldenPaths}`,
    `- **System Invariants**: ${t.invariants}`,
    `- **Formal Specifications**: ${t.formalSpecs}`,
    `- **Incident Regressions**: ${t.incidentRegressions}`,
    `- **Mutation Targets**: ${t.mutationTargets} (min overall score: ${t.minOverallMutationScore ?? "n/a"}%)`,
    `- **Unique Registered Test Files**: ${t.uniqueRegisteredTestFiles}`,
    `- **Performance Budgets**: ${t.sqlQueryBudgets} SQL EXPLAIN plans, ${t.apiLatencyBudgets} API latency endpoints`,
    "",
    "| Golden Path | Criticality | Protected Files | Invariants | Specs | Registered Tests |",
    "| --- | --- | ---: | ---: | ---: | ---: |",
    ...rows,
  ];
}

function renderLimitationsSection(lim) {
  const lines = [
    "",
    "## 3. Unverified & Known Limitations",
    "",
    `- **Legacy Guardrail Baseline Debt**: ${lim.legacyBaselinedDebt.totalViolations} total baselined violation(s) across ${lim.legacyBaselinedDebt.uniqueEntries} entry key(s) in \`scripts/guardrails/baseline.json\`.`,
    `- **Checks Not Executed Locally**: ${lim.unexecutedLocalChecks.length === 0 ? "None" : lim.unexecutedLocalChecks.join(", ")}.`,
    ...lim.externalGovernanceLimits.map(
      (note) => `- **External / Environmental Limit**: ${note}`,
    ),
  ];
  if (lim.formalModelBounds.length > 0) {
    lines.push("", "### Formal Model Bounds & Assumptions", "");
    for (const s of lim.formalModelBounds) {
      lines.push(`- **${s.id}**: ${s.bounds} *Assumptions*: ${s.assumptions}`);
    }
  }
  lines.push("");
  return lines;
}

export function generateQualityDashboard({
  rootDir = ROOT,
  writeFiles = true,
  writeDoc = false,
} = {}) {
  const registries = {
    goldenPaths: readJsonIfExists(
      join(rootDir, "verification/golden-paths.json"),
    ),
    invariants: readJsonIfExists(join(rootDir, "verification/invariants.json")),
    specMap: readJsonIfExists(join(rootDir, "verification/spec-map.json")),
    incidents: readJsonIfExists(join(rootDir, "verification/incidents.json")),
    mutationConfig: readJsonIfExists(
      join(rootDir, "verification/mutation-config.json"),
    ),
  };
  const baseline = readJsonIfExists(
    join(rootDir, "scripts/guardrails/baseline.json"),
  );
  const budgets = readJsonIfExists(
    join(rootDir, "scripts/guardrails/budgets.json"),
  );

  const measuredGuarantees = collectMeasuredGuarantees(rootDir);
  const inferredCoverage = buildInferredCoverage(registries, budgets);
  const unverifiedAndKnownLimitations = buildKnownLimitations(
    measuredGuarantees,
    summarizeBaselineDebt(baseline),
    registries.specMap,
  );
  const dashboard = {
    ok: measuredGuarantees.every((m) => m.status !== "FAIL"),
    generatedAt: new Date().toISOString(),
    measuredGuarantees,
    inferredCoverage,
    unverifiedAndKnownLimitations,
  };
  const markdown = [
    ...renderMeasuredSection(dashboard),
    ...renderCoverageSection(inferredCoverage),
    ...renderLimitationsSection(unverifiedAndKnownLimitations),
  ].join("\n");

  if (writeFiles) {
    const cacheDir = join(rootDir, ".cache/verification");
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(
      join(cacheDir, "quality-dashboard.json"),
      `${JSON.stringify(dashboard, null, 2)}\n`,
      "utf8",
    );
    writeFileSync(join(cacheDir, "quality-dashboard.md"), markdown, "utf8");
    if (writeDoc) {
      const mdOut = join(rootDir, "docs/verification/quality-dashboard.md");
      mkdirSync(dirname(mdOut), { recursive: true });
      writeFileSync(mdOut, markdown, "utf8");
    }
  }
  return { dashboard, markdown };
}

function main() {
  const jsonFlag = process.argv.includes("--json");
  const writeDoc = process.argv.includes("--write-doc");
  const { dashboard } = generateQualityDashboard({
    rootDir: ROOT,
    writeFiles: true,
    writeDoc,
  });
  if (jsonFlag) {
    console.log(JSON.stringify(dashboard, null, 2));
  } else {
    const passed = dashboard.measuredGuarantees.filter(
      (m) => m.status === "PASS",
    ).length;
    const failed = dashboard.measuredGuarantees.filter(
      (m) => m.status === "FAIL",
    ).length;
    const notRun = dashboard.measuredGuarantees.filter(
      (m) => m.status === "NOT_RUN",
    ).length;
    console.log(
      `✓ Quality dashboard generated (${passed} PASS, ${failed} FAIL, ${notRun} NOT_RUN; ${dashboard.inferredCoverage.totals.goldenPaths} golden paths)`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
