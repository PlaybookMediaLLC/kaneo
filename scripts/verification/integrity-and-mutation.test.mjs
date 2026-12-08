import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";
import { checkExpandOnlySql } from "../ci/check-expand-only.mjs";
import { validateNewMigrationSql } from "../guardrails/check-migrations.mjs";
import {
  checkAgentsMdIntegrity,
  checkRegistryWeakening,
  checkTestAndCiIntegrity,
} from "./check-integrity.mjs";
import { generateQualityDashboard } from "./quality-dashboard.mjs";
import { generateMutations, runMutationSuite } from "./run-mutation.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "kaneo-verify-test-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function writeFileRel(rootDir, relPath, content) {
  const abs = join(rootDir, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, "utf8");
}

function git(dir, args) {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: "pipe",
  });
}

function initGitRepo(dir) {
  git(dir, ["init"]);
  git(dir, ["config", "user.email", "verify@example.com"]);
  git(dir, ["config", "user.name", "Verify Test"]);
}

function buildValidAppendedSection(baseline) {
  return [
    "",
    baseline.requiredAppendedSectionHeading,
    "",
    ...baseline.requiredAppendedSubheadings.flatMap((h) => [h, ""]),
    "References:",
    ...baseline.requiredAppendedReferences.map((r) => `- \`${r}\``),
    "",
  ].join("\n");
}

function buildValidCiYaml() {
  return `name: CI
on: [pull_request]
jobs:
  quality:
    runs-on: ubuntu-24.04
    steps:
      - name: Guardrails
        run: pnpm guardrails
  unit:
    runs-on: ubuntu-24.04
    steps:
      - name: Unit tests
        run: pnpm test
  integration:
    runs-on: ubuntu-24.04
    steps:
      - name: Integration tests
        run: pnpm test:integration
  smoke:
    runs-on: ubuntu-24.04
    steps:
      - name: Smoke tests
        run: pnpm test:e2e
  golden-path-verification:
    runs-on: ubuntu-24.04
    steps:
      - name: Golden paths
        run: pnpm verify:golden-paths
  ci-result:
    runs-on: ubuntu-24.04
    steps:
      - name: Result
        run: echo ok
`;
}

function buildValidLatencyYaml() {
  return `name: Latency
on: [pull_request]
jobs:
  latency-budget:
    runs-on: ubuntu-24.04
    steps:
      - name: Run perf
        run: pnpm perf:all
`;
}

function buildValidCodeowners() {
  return [
    "/verification/ @PlaybookMediaLLC/core",
    "/scripts/verification/ @PlaybookMediaLLC/core",
    "/scripts/guardrails/ @PlaybookMediaLLC/core",
    "/AGENTS.md @PlaybookMediaLLC/core",
    "/.github/workflows/ @PlaybookMediaLLC/core",
    "/.github/CODEOWNERS @PlaybookMediaLLC/core",
    "",
  ].join("\n");
}

test("checkAgentsMdIntegrity passes on intact prefix + mandatory appended section", () => {
  withTempDir((dir) => {
    const baseline = JSON.parse(
      readFileSync(join(ROOT, "verification/agents-md-baseline.json"), "utf8"),
    );
    const originalPrefix = readFileSync(join(ROOT, "AGENTS.md")).subarray(
      0,
      baseline.preservedPrefixByteLength,
    );
    writeFileRel(
      dir,
      "verification/agents-md-baseline.json",
      JSON.stringify(baseline),
    );
    writeFileSync(
      join(dir, "AGENTS.md"),
      Buffer.concat([
        originalPrefix,
        Buffer.from(buildValidAppendedSection(baseline), "utf8"),
      ]),
    );
    writeFileRel(
      dir,
      "apps/api/AGENTS.md",
      [
        "# API",
        "## Hard rejection rules",
        "## Required request and query path",
        "## Evidence required before completion",
      ].join("\n"),
    );
    writeFileRel(dir, "apps/mobile/AGENTS.md", "# Mobile\n## Rules\n");

    const res = checkAgentsMdIntegrity(dir);
    assert.equal(
      res.ok,
      true,
      `Expected pass, got: ${res.violations.join("; ")}`,
    );
    assert.equal(res.violations.length, 0);
  });
});

test("checkAgentsMdIntegrity fails when 1 line of pre-existing AGENTS.md is altered or deleted", () => {
  withTempDir((dir) => {
    const baseline = JSON.parse(
      readFileSync(join(ROOT, "verification/agents-md-baseline.json"), "utf8"),
    );
    const originalPrefix = readFileSync(join(ROOT, "AGENTS.md"))
      .subarray(0, baseline.preservedPrefixByteLength)
      .toString("utf8");
    const alteredPrefix = originalPrefix.replace(
      "Keep boards fast.",
      "Boards speed optional.",
    );
    writeFileRel(
      dir,
      "verification/agents-md-baseline.json",
      JSON.stringify(baseline),
    );
    writeFileRel(
      dir,
      "AGENTS.md",
      alteredPrefix + buildValidAppendedSection(baseline),
    );

    const res = checkAgentsMdIntegrity(dir);
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v) => v.includes("SHA-256 mismatch") || v.includes("truncated"),
      ),
      `Expected prefix mismatch violation, got: ${res.violations.join("; ")}`,
    );
  });
});

test("checkAgentsMdIntegrity fails when appended mandatory section or required reference is removed", () => {
  withTempDir((dir) => {
    const baseline = JSON.parse(
      readFileSync(join(ROOT, "verification/agents-md-baseline.json"), "utf8"),
    );
    const originalPrefix = readFileSync(join(ROOT, "AGENTS.md")).subarray(
      0,
      baseline.preservedPrefixByteLength,
    );
    writeFileRel(
      dir,
      "verification/agents-md-baseline.json",
      JSON.stringify(baseline),
    );

    // Case 1: appended section removed completely
    writeFileSync(join(dir, "AGENTS.md"), originalPrefix);
    const missingSection = checkAgentsMdIntegrity(dir);
    assert.equal(missingSection.ok, false);
    assert.ok(
      missingSection.violations.some((v) =>
        v.includes(baseline.requiredAppendedSectionHeading),
      ),
    );

    // Case 2: required reference removed from appended section
    const weakenedAppended = buildValidAppendedSection(baseline).replace(
      "pnpm verify:integrity",
      "pnpm lint",
    );
    writeFileSync(
      join(dir, "AGENTS.md"),
      Buffer.concat([originalPrefix, Buffer.from(weakenedAppended, "utf8")]),
    );
    const missingRef = checkAgentsMdIntegrity(dir);
    assert.equal(missingRef.ok, false);
    assert.ok(
      missingRef.violations.some((v) => v.includes("pnpm verify:integrity")),
    );
  });
});

test("checkRegistryWeakening catches removed golden path, removed test, removed invariant, and lowered mutation minScore", () => {
  withTempDir((dir) => {
    initGitRepo(dir);
    const registryFiles = [
      "verification/golden-paths.json",
      "verification/invariants.json",
      "verification/spec-map.json",
      "verification/incidents.json",
      "verification/mutation-config.json",
    ];
    for (const rel of registryFiles) {
      cpSync(join(ROOT, rel), join(dir, rel));
    }
    git(dir, ["add", "."]);
    git(dir, ["commit", "-m", "baseline registries"]);

    // Baseline should pass cleanly
    const clean = checkRegistryWeakening(dir, "HEAD");
    assert.equal(clean.ok, true);

    // Weaken golden-paths.json: remove a GP and remove a test from another GP
    const gpData = JSON.parse(
      readFileSync(join(dir, "verification/golden-paths.json"), "utf8"),
    );
    const removedGpId = gpData.goldenPaths.pop().id;
    const removedTest = gpData.goldenPaths[0].tests.unit.pop();
    writeFileRel(
      dir,
      "verification/golden-paths.json",
      JSON.stringify(gpData, null, 2),
    );

    // Weaken invariants.json: remove an invariant
    const invData = JSON.parse(
      readFileSync(join(dir, "verification/invariants.json"), "utf8"),
    );
    const removedInvId = invData.invariants.pop().id;
    writeFileRel(
      dir,
      "verification/invariants.json",
      JSON.stringify(invData, null, 2),
    );

    // Weaken mutation-config.json: lower minOverallScore and a target's minScore
    const mutData = JSON.parse(
      readFileSync(join(dir, "verification/mutation-config.json"), "utf8"),
    );
    mutData.minOverallScore -= 5;
    mutData.targets[0].minScore -= 10;
    writeFileRel(
      dir,
      "verification/mutation-config.json",
      JSON.stringify(mutData, null, 2),
    );

    const res = checkRegistryWeakening(dir, "HEAD");
    assert.equal(res.ok, false);
    assert.ok(res.violations.some((v) => v.includes(removedGpId)));
    assert.ok(res.violations.some((v) => v.includes(removedTest)));
    assert.ok(res.violations.some((v) => v.includes(removedInvId)));
    assert.ok(res.violations.some((v) => v.includes("minOverallScore")));
    assert.ok(res.violations.some((v) => v.includes(mutData.targets[0].id)));
  });
});

test("checkTestAndCiIntegrity catches removed CI job, continue-on-error bypass, deleted test file, and assertion removal", () => {
  withTempDir((dir) => {
    initGitRepo(dir);
    writeFileRel(dir, ".github/workflows/ci.yml", buildValidCiYaml());
    writeFileRel(
      dir,
      ".github/workflows/latency-budget.yml",
      buildValidLatencyYaml(),
    );
    writeFileRel(
      dir,
      ".github/workflows/quills-database.yml",
      "name: QDB\non: [push]\njobs:\n  migration-and-isolation:\n    runs-on: ubuntu-latest\n    steps:\n      - run: pnpm test:quills\n",
    );
    writeFileRel(
      dir,
      ".github/workflows/quills-web.yml",
      "name: QWeb\non: [push]\njobs:\n  framework:\n    runs-on: ubuntu-latest\n    steps:\n      - run: pnpm test\n",
    );
    writeFileRel(
      dir,
      ".github/workflows/security-audit.yml",
      "name: Sec\non: [push]\njobs:\n  dependency-audit:\n    runs-on: ubuntu-latest\n    steps:\n      - run: pnpm audit\n  container-scan:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo scan\n",
    );
    writeFileRel(
      dir,
      ".github/workflows/helm-validate.yml",
      "name: Helm\non: [push]\njobs:\n  helm:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo helm\n",
    );
    writeFileRel(dir, ".github/CODEOWNERS", buildValidCodeowners());
    writeFileRel(
      dir,
      "tests/verification/sample.test.ts",
      'test("a", () => { expect(1).toBe(1); expect(2).toBe(2); });\n',
    );
    writeFileRel(
      dir,
      "tests/verification/delete-me.test.ts",
      'test("b", () => { expect(true).toBe(true); });\n',
    );
    git(dir, ["add", "."]);
    git(dir, ["commit", "-m", "initial"]);

    const clean = checkTestAndCiIntegrity(dir, "HEAD");
    assert.equal(
      clean.ok,
      true,
      `Expected clean pass, got: ${clean.violations.join("; ")}`,
    );

    // 1. Remove golden-path-verification job & inject continue-on-error: true
    const brokenCi = buildValidCiYaml()
      .replace(/  golden-path-verification:[\s\S]*?(?=  ci-result:)/, "")
      .replace(
        "run: pnpm test",
        "continue-on-error: true\n        run: pnpm test",
      );
    writeFileRel(dir, ".github/workflows/ci.yml", brokenCi);

    // 2. Inject if: false into latency-budget.yml
    writeFileRel(
      dir,
      ".github/workflows/latency-budget.yml",
      buildValidLatencyYaml().replace(
        "run: pnpm perf:all",
        "if: false\n        run: pnpm perf:all",
      ),
    );

    // 3. Delete a protected test file and reduce assertions in another
    unlinkSync(join(dir, "tests/verification/delete-me.test.ts"));
    writeFileRel(
      dir,
      "tests/verification/sample.test.ts",
      'test("a", () => { expect(1).toBe(1); });\n',
    );

    // 4. Remove a protected path from CODEOWNERS
    writeFileRel(
      dir,
      ".github/CODEOWNERS",
      buildValidCodeowners().replace(
        "/verification/ @PlaybookMediaLLC/core\n",
        "",
      ),
    );

    const res = checkTestAndCiIntegrity(dir, "HEAD");
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) => v.includes("golden-path-verification")),
    );
    assert.ok(res.violations.some((v) => v.includes("continue-on-error")));
    assert.ok(res.violations.some((v) => v.includes("always-false if")));
    assert.ok(res.violations.some((v) => v.includes("delete-me.test.ts")));
    assert.ok(res.violations.some((v) => v.includes("reduced test rigor")));
    assert.ok(res.violations.some((v) => v.includes("CODEOWNERS")));

    // 5. Expression bypasses (if: ${{ 1 == 2 }}, continue-on-error: ${{ true }}, no-op run) must be caught
    const exprBypassCi = buildValidCiYaml().replace(
      "run: pnpm verify:golden-paths",
      `if: \${{ 1 == 2 }}\n        continue-on-error: \${{ true }}\n        run: echo bypassed`,
    );
    writeFileRel(dir, ".github/workflows/ci.yml", exprBypassCi);
    const exprRes = checkTestAndCiIntegrity(dir, "HEAD");
    assert.equal(exprRes.ok, false);
    assert.ok(exprRes.violations.some((v) => v.includes("always-false if")));
    assert.ok(exprRes.violations.some((v) => v.includes("continue-on-error")));
    assert.ok(
      exprRes.violations.some((v) => v.includes("verify:golden-paths")),
    );

    // 6. Self-authored comment marker must NOT bypass assertion-reduction check
    writeFileRel(
      dir,
      "tests/verification/sample.test.ts",
      '// verification-integrity: approved-refactor\ntest("a", () => { expect(1).toBe(1); });\n',
    );
    const withComment = checkTestAndCiIntegrity(dir, "HEAD");
    assert.equal(withComment.ok, false);
    assert.equal(
      withComment.violations.some((v) => v.includes("sample.test.ts")),
      true,
    );
  });
});

test("generateMutations produces valid, parseable, distinct mutations across real Kaneo source files", () => {
  const sampleFiles = [
    "apps/api/src/billing/subscription-state.ts",
    "apps/api/src/utils/validate-dates.ts",
    "apps/api/src/plugins/gitea/utils/verify-signature.ts",
    "apps/api/src/time-entry/duration.ts",
    "scripts/ci/check-expand-only.mjs",
  ];
  const seenKinds = new Set();

  for (const relPath of sampleFiles) {
    const source = readFileSync(join(ROOT, relPath), "utf8");
    const mutants = generateMutations(source, 15);
    assert.ok(mutants.length > 0, `Expected mutants for ${relPath}`);
    assert.ok(mutants.length <= 15, `Expected cap <= 15 for ${relPath}`);

    const uniqueSources = new Set();
    for (const m of mutants) {
      assert.notEqual(m.mutatedSource, source);
      assert.equal(uniqueSources.has(m.mutatedSource), false);
      uniqueSources.add(m.mutatedSource);
      seenKinds.add(m.kind);
      // Must parse cleanly as TypeScript/ESM without syntax errors
      assert.doesNotThrow(() =>
        parse(m.mutatedSource, {
          sourceType: "unambiguous",
          plugins: [
            "typescript",
            "jsx",
            "decorators-legacy",
            "importAttributes",
          ],
          errorRecovery: false,
        }),
      );
    }

    // Determinism check: calling twice yields identical mutant IDs & sources
    const secondRun = generateMutations(source, 15);
    assert.deepEqual(
      mutants.map((m) => [m.id, m.mutatedSource]),
      secondRun.map((m) => [m.id, m.mutatedSource]),
    );
  }

  for (const expectedKind of [
    "binary-operator",
    "logical-operator",
    "unary-negation",
    "boolean-literal",
    "guard-removal",
    "set-element",
  ]) {
    assert.ok(
      seenKinds.has(expectedKind),
      `Expected mutation kind "${expectedKind}"`,
    );
  }
});

test("runMutationSuite executes baseline, kills mutants, and always restores original source", () => {
  withTempDir((dir) => {
    const targetSrc = `export const ALLOWED = new Set(["active"]);
export function canProceed(status, count) {
  if (!ALLOWED.has(status)) {
    return false;
  }
  return count > 0;
}
`;
    const testSrc = `import assert from "node:assert/strict";
import test from "node:test";
import { canProceed } from "./target.mjs";
test("canProceed checks status and count", () => {
  assert.equal(canProceed("active", 1), true);
  assert.equal(canProceed("inactive", 1), false);
  assert.equal(canProceed("active", 0), false);
  assert.equal(canProceed("active", -1), false);
});
`;
    writeFileRel(dir, "src/target.mjs", targetSrc);
    writeFileRel(dir, "src/target.test.mjs", testSrc);
    writeFileRel(
      dir,
      "verification/mutation-config.json",
      JSON.stringify({
        version: 1,
        minOverallScore: 80,
        targets: [
          {
            id: "sample-target",
            file: "src/target.mjs",
            goldenPath: "GP-01",
            minScore: 80,
            testCommand: [process.execPath, "--test", "src/target.test.mjs"],
          },
        ],
      }),
    );

    const report = runMutationSuite({ rootDir: dir, maxPerTarget: 10 });
    assert.equal(report.ok, true);
    assert.ok(report.totalMutants >= 4);
    assert.equal(report.overallScore, 100);
    assert.equal(readFileSync(join(dir, "src/target.mjs"), "utf8"), targetSrc);
  });
});

test("hardened checkExpandOnlySql catches bare DROP, TRUNCATE, and unsafe NOT NULL ADD, while allowing safe DDL", () => {
  // Bare ALTER TABLE ... DROP column (without COLUMN keyword)
  const bareDrop = checkExpandOnlySql(
    "ALTER TABLE task DROP title;",
    "0099_drop.sql",
  );
  assert.ok(bareDrop.some((v) => v.includes("DROP COLUMN")));

  // Explicit DROP COLUMN & DROP TABLE & RENAME & ALTER TYPE
  assert.ok(
    checkExpandOnlySql("ALTER TABLE task DROP COLUMN title;", "0099.sql")
      .length > 0,
  );
  assert.ok(checkExpandOnlySql("DROP TABLE task;", "0099.sql").length > 0);
  assert.ok(
    checkExpandOnlySql("ALTER TABLE task RENAME COLUMN a TO b;", "0099.sql")
      .length > 0,
  );
  assert.ok(
    checkExpandOnlySql("ALTER TABLE task RENAME TO task_old;", "0099.sql")
      .length > 0,
  );
  assert.ok(
    checkExpandOnlySql(
      "ALTER TABLE task ALTER COLUMN title TYPE varchar(10);",
      "0099.sql",
    ).length > 0,
  );

  // TRUNCATE
  const trunc = checkExpandOnlySql("TRUNCATE task;", "0099_trunc.sql");
  assert.ok(trunc.some((v) => v.includes("TRUNCATE")));

  // Unsafe ADD COLUMN NOT NULL without DEFAULT (even with allow-contract) & SET NOT NULL
  const unsafeAdd = checkExpandOnlySql(
    "ALTER TABLE task ADD COLUMN foo text NOT NULL;",
    "0099_add.sql",
  );
  assert.ok(unsafeAdd.some((v) => v.includes("NOT NULL without DEFAULT")));
  const allowContractAdd = checkExpandOnlySql(
    "-- expand-contract: allow-contract\nALTER TABLE task ADD COLUMN foo text NOT NULL;",
    "0099_abuse.sql",
  );
  assert.ok(
    allowContractAdd.some((v) => v.includes("NOT NULL without DEFAULT")),
  );
  assert.ok(
    checkExpandOnlySql(
      "ALTER TABLE task ALTER COLUMN description SET NOT NULL;",
      "0099_snn.sql",
    ).some((v) => v.includes("SET NOT NULL")),
  );

  // Safe ADD COLUMN NOT NULL WITH DEFAULT
  const safeAdd = checkExpandOnlySql(
    "ALTER TABLE task ADD COLUMN foo text NOT NULL DEFAULT '';",
    "0099_safe.sql",
  );
  assert.deepEqual(safeAdd, []);

  // Safe DROP CONSTRAINT, DROP NOT NULL, ADD CONSTRAINT CHECK, comments, and allow-contract marker
  assert.deepEqual(
    checkExpandOnlySql(
      "ALTER TABLE task DROP CONSTRAINT fk_task_project;",
      "0099_c.sql",
    ),
    [],
  );
  assert.deepEqual(
    checkExpandOnlySql(
      "ALTER TABLE task ALTER COLUMN due_date DROP NOT NULL;",
      "0099_dn.sql",
    ),
    [],
  );
  assert.deepEqual(
    checkExpandOnlySql(
      "ALTER TABLE task ADD CONSTRAINT chk_title CHECK (title IS NOT NULL);",
      "0099_chk.sql",
    ),
    [],
  );
  assert.deepEqual(
    checkExpandOnlySql(
      "-- DROP TABLE task;\n/* TRUNCATE task; */\nCREATE INDEX idx_t ON task (id);",
      "0099_i.sql",
    ),
    [],
  );
  assert.deepEqual(
    checkExpandOnlySql(
      "-- expand-contract: allow-contract\nALTER TABLE task DROP COLUMN old_col;",
      "0099_ok.sql",
    ),
    [],
  );
});

test("hardened validateNewMigrationSql catches DROP POLICY and permissive USING (true) RLS policies", () => {
  const dropPol = validateNewMigrationSql(
    "apps/api/drizzle/quills/0010_bad.sql",
    "DROP POLICY workspace_isolation ON quills.posts;\nSELECT quills_migrations.capture_schema_manifest();",
    { requireManifestCapture: true },
  );
  assert.ok(dropPol.some((v) => v.includes("DROP POLICY")));

  const alterPermissive = validateNewMigrationSql(
    "apps/api/drizzle/quills/0010_bad2.sql",
    "ALTER POLICY p ON quills.posts USING (true);\nSELECT quills_migrations.capture_schema_manifest();",
    { requireManifestCapture: true },
  );
  assert.ok(alterPermissive.some((v) => v.includes("USING (true)")));

  const createPermissive = validateNewMigrationSql(
    "apps/api/drizzle/quills/0010_bad3.sql",
    "CREATE POLICY p ON quills.posts USING (true);\nSELECT quills_migrations.capture_schema_manifest();",
    { requireManifestCapture: true },
  );
  assert.ok(createPermissive.some((v) => v.includes("USING (true)")));

  const validQuills = validateNewMigrationSql(
    "apps/api/drizzle/quills/0010_good.sql",
    "CREATE POLICY p ON quills.posts USING (workspace_id = current_setting('quills.workspace_id', true));\nSELECT quills_migrations.capture_schema_manifest();",
    { requireManifestCapture: true },
  );
  assert.deepEqual(validQuills, []);
});

test("generateQualityDashboard separates measured guarantees, inferred coverage, and known limitations", () => {
  // Verify against real repo registries without writing outside owned paths
  const realRes = generateQualityDashboard({
    rootDir: ROOT,
    writeFiles: false,
  });
  assert.ok(realRes.dashboard.inferredCoverage.totals.goldenPaths >= 16);
  assert.ok(realRes.dashboard.inferredCoverage.totals.invariants >= 18);
  assert.ok(
    realRes.dashboard.unverifiedAndKnownLimitations.legacyBaselinedDebt
      .uniqueEntries > 0,
  );
  assert.ok(realRes.markdown.includes("## 1. Measured Guarantees"));
  assert.ok(
    realRes.markdown.includes("## 2. Inferred Coverage (Registry-Mapped)"),
  );
  assert.ok(realRes.markdown.includes("## 3. Unverified & Known Limitations"));

  // Verify full file generation in isolated temp dir using real report schemas
  withTempDir((dir) => {
    for (const rel of [
      "verification/golden-paths.json",
      "verification/invariants.json",
      "verification/spec-map.json",
      "verification/incidents.json",
      "verification/mutation-config.json",
      "scripts/guardrails/baseline.json",
      "scripts/guardrails/budgets.json",
    ]) {
      cpSync(join(ROOT, rel), join(dir, rel));
    }
    writeFileRel(
      dir,
      ".cache/verification/formal-report.json",
      JSON.stringify({
        ok: true,
        generatedAt: "2026-12-06T00:00:00Z",
        summary: { totalModels: 10, totalStatesExplored: 4629 },
      }),
    );
    writeFileRel(
      dir,
      ".cache/verification/change-impact.json",
      JSON.stringify({
        timestamp: "2026-12-06T00:00:00Z",
        tier: 2,
        directFiles: ["apps/api/src/billing/subscription-state.ts"],
        impactedGoldenPaths: ["GP-07"],
      }),
    );
    const { dashboard } = generateQualityDashboard({
      rootDir: dir,
      writeFiles: true,
      writeDoc: true,
    });
    assert.equal(dashboard.ok, true);
    const formal = dashboard.measuredGuarantees.find(
      (m) => m.id === "formal-verification",
    );
    assert.equal(formal.status, "PASS");
    assert.ok(formal.summary.includes("10 model(s), 4629 states explored"));
    const impact = dashboard.measuredGuarantees.find(
      (m) => m.id === "change-impact",
    );
    assert.ok(
      impact.summary.includes("1 changed file(s), 1 affected golden path(s)"),
    );
    assert.ok(
      readFileSync(
        join(dir, ".cache/verification/quality-dashboard.md"),
        "utf8",
      ).includes("4629 states explored"),
    );
    assert.ok(
      readFileSync(
        join(dir, "docs/verification/quality-dashboard.md"),
        "utf8",
      ).includes("4629 states explored"),
    );
    assert.equal(
      JSON.parse(
        readFileSync(
          join(dir, ".cache/verification/quality-dashboard.json"),
          "utf8",
        ),
      ).ok,
      true,
    );
  });
});

test("check-expand-only.mjs CLI exits 2 on missing args, 0 on safe SQL, and 1 on destructive SQL", () => {
  const cli = join(ROOT, "scripts/ci/check-expand-only.mjs");
  const noArgs = spawnSync(process.execPath, [cli], { encoding: "utf8" });
  assert.equal(noArgs.status, 2);

  withTempDir((dir) => {
    const safeSql = join(dir, "0001_safe.sql");
    const badSql = join(dir, "0002_bad.sql");
    const nonSql = join(dir, "notes.txt");
    writeFileSync(
      safeSql,
      "ALTER TABLE task ADD COLUMN note text DEFAULT '';\n",
    );
    writeFileSync(badSql, "ALTER TABLE task DROP title;\n");
    writeFileSync(nonSql, "DROP TABLE task;\n");

    const okRes = spawnSync(process.execPath, [cli, safeSql, nonSql], {
      encoding: "utf8",
    });
    assert.equal(okRes.status, 0, okRes.stderr);

    const badRes = spawnSync(process.execPath, [cli, badSql], {
      encoding: "utf8",
    });
    assert.equal(badRes.status, 1);
    assert.match(badRes.stderr, /destructive SQL/);
  });
});
