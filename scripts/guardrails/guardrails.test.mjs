import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { scanSource } from "./ast-scanner.mjs";
import { countFindings, evaluateAgainstBaseline } from "./baseline.mjs";
import {
  evaluateBundleBudgets,
  measureWebDist,
} from "./check-bundle-budgets.mjs";
import {
  checkMigrations,
  stripSqlComments,
  validateLineageJournal,
  validateNewMigrationSql,
} from "./check-migrations.mjs";
import { checkRatchetIntegrity } from "./git-utils.mjs";
import { runGuardrails } from "./run.mjs";
import { buildPlan } from "./ship-check.mjs";

const STRUCTURAL = {
  maxFileLines: 50,
  maxFunctionLines: 12,
  maxComponentLines: 20,
  maxCyclomaticComplexity: 4,
  maxNestingDepth: 2,
  maxParams: 3,
};

const RELAXED_STRUCTURAL = {
  ...STRUCTURAL,
  maxFileLines: 200,
  maxFunctionLines: 80,
  maxCyclomaticComplexity: 20,
  maxNestingDepth: 10,
};

function initTempGitRepo(dir) {
  execFileSync("git", ["init", "-q", "-b", "staging"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@example.com"], {
    cwd: dir,
  });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: dir });
}

test("ast-scanner catches structural limits and recognizes memo/forwardRef React components", () => {
  const code = `
export function bloated(a: number, b: number, c: number, d: number) {
  if (a > 0) {
    if (b > 0) {
      if (c > 0) {
        return a && b && c && d ? 1 : 2;
      }
    }
  }
  const x1 = 1;
  const x2 = 2;
  const x3 = 3;
  const x4 = 4;
  return x1 + x2 + x3 + x4;
}
`;
  const findings = scanSource("apps/api/src/example.ts", code, STRUCTURAL);
  const rules = new Set(findings.map((f) => f.rule));
  assert.ok(rules.has("max-params"));
  assert.ok(rules.has("max-nesting-depth"));
  assert.ok(rules.has("max-cyclomatic-complexity"));
  assert.ok(rules.has("max-function-lines"));

  // A 15-line memo component exceeds maxFunctionLines (12) but fits maxComponentLines (20).
  const memoComp = `
export const TaskCard = memo((props: { title: string }) => {
  const a = props.title;
  const b = a.trim();
  const c = b.toUpperCase();
  const d = c.slice(0, 10);
  const e = d.length;
  const f = e + 1;
  const g = f + 1;
  const h = g + 1;
  const i = h + 1;
  const j = i + 1;
  return <div>{j}</div>;
});
`;
  const compFindings = scanSource(
    "apps/web/src/components/card.tsx",
    memoComp,
    STRUCTURAL,
  );
  assert.deepEqual(compFindings, []);
});

test("ast-scanner catches pool.query, db.query.* N+1 loops, JOIN unbounded queries, and RLS escapes", () => {
  const badApiCode = `
/*
 * @ts-nocheck
 */
export async function run(items: string[], db: unknown, pool: unknown, ctx: unknown) {
  console.log("debug");
  const castVal = items as any;
  for (const id of items) {
    await pool.query("SELECT 1", [id]);
    await db.query.taskTable.findFirst({ where: id });
    await ctx.db.select().from(schema.taskTable).innerJoin(projectTable, eq(projectTable.id, taskTable.projectId));
  }
  await db.query.taskTable.findMany({ where: castVal });
  try {
    const a = "SET LOCAL ROLE postgres";
    const b = "SELECT set_config('quills.workspace_id', 'ws', true)";
    return a + b;
  } catch {}
}
`;
  const findings = scanSource(
    "apps/api/src/task/bad.ts",
    badApiCode,
    RELAXED_STRUCTURAL,
  );
  const rules = new Set(findings.map((f) => f.rule));
  assert.ok(rules.has("unsafe-suppression"));
  assert.ok(rules.has("no-console-log"));
  assert.ok(rules.has("no-as-any"));
  assert.equal(
    findings.filter((f) => f.rule === "n-plus-one-db-loop").length,
    3,
  );
  assert.equal(
    findings.filter((f) => f.rule === "unbounded-hot-query").length,
    2,
  );
  assert.ok(rules.has("silent-catch"));
  assert.equal(
    findings.filter((f) => f.rule === "quills-privileged-sql").length,
    2,
  );

  const safeApiCode = `
export async function listTasks(db: { select: () => unknown; query: unknown }, req: { query: { toString: () => string } }, id: string) {
  for (const item of [id]) {
    await fetch(req.query.toString() + item);
  }
  try {
    const one = await db.select().from(taskTable).where(eq(taskTable.id, id));
    const page = await db.select().from(taskTable).limit(50);
    const rel = await db.query.taskTable.findMany({ limit: 25 });
    // guardrails-allow-unbounded
    const intentional = await db.select().from(taskTable);
    // Comment mentioning SET LOCAL ROLE postgres must not trigger SQL literal check.
    return { one, page, rel, intentional };
  } catch {
    // Expected fallback when cache warms up.
    return { one: [], page: [], rel: [], intentional: [] };
  }
}
`;
  const safeFindings = scanSource(
    "apps/api/src/task/safe.ts",
    safeApiCode,
    RELAXED_STRUCTURAL,
  );
  assert.deepEqual(safeFindings, []);
});

test("ast-scanner flags skipped/focused tests and Quills route system bypasses", () => {
  const skippedTest = `
import { describe, it } from "vite-plus/test";
describe.only("suite", () => {
  it.skip("broken case", () => {});
});
`;
  const testFindings = scanSource(
    "tests/api/sample.test.ts",
    skippedTest,
    STRUCTURAL,
  );
  assert.equal(
    testFindings.filter((f) => f.rule === "no-focused-or-skipped-test").length,
    2,
  );

  const badQuillsRoute = `
export function handler() {
  const q = "SET RO" + "LE postgres";
  return withQuillsSystemWorkspace("ws", async () => q);
}
`;
  const quillsFindings = scanSource(
    "apps/api/src/quills/feedback/bad-route.ts",
    badQuillsRoute,
    STRUCTURAL,
  );
  assert.ok(
    quillsFindings.some((f) => f.rule === "quills-system-workspace-in-route"),
  );
  assert.ok(quillsFindings.some((f) => f.rule === "quills-privileged-sql"));
});

test("baseline ratchet permits existing debt, blocks increases, and reports improvements", () => {
  const initial = [
    {
      rule: "silent-catch",
      file: "apps/api/src/a.ts",
      line: 10,
      symbol: "L10",
    },
    { rule: "max-params", file: "apps/api/src/b.ts", line: 5, symbol: "foo" },
  ];
  const baseline = { version: 1, entries: countFindings(initial) };

  const unchanged = evaluateAgainstBaseline(initial, baseline, [
    "apps/api/src/a.ts",
    "apps/api/src/b.ts",
  ]);
  assert.equal(unchanged.regressions.length, 0);
  assert.equal(unchanged.resolvedEntries.length, 0);

  const regressed = evaluateAgainstBaseline(
    [
      ...initial,
      {
        rule: "silent-catch",
        file: "apps/api/src/a.ts",
        line: 22,
        symbol: "L22",
      },
    ],
    baseline,
    ["apps/api/src/a.ts", "apps/api/src/b.ts"],
  );
  assert.equal(regressed.regressions.length, 1);

  const improved = evaluateAgainstBaseline([initial[1]], baseline, [
    "apps/api/src/a.ts",
    "apps/api/src/b.ts",
  ]);
  assert.equal(improved.regressions.length, 0);
  assert.equal(improved.resolvedEntries.length, 1);
  assert.equal(
    improved.resolvedEntries[0].key,
    "silent-catch::apps/api/src/a.ts",
  );
});

test("migration guardrail catches journal drift, SQL comments, non-trailing manifest, and staged/untracked edits", () => {
  assert.equal(
    stripSqlComments(
      "SELECT 'a--b' /* block */;-- trailing\nDROP/*c*/TABLE t;",
    ).trim(),
    "SELECT 'a--b'  ;\nDROP TABLE t;",
  );

  const commentBypass = validateNewMigrationSql(
    "apps/api/drizzle/quills/0099_bad.sql",
    "ALTER TABLE quills.posts NO FORCE ROW LEVEL SECURITY;\n/* SELECT quills_migrations.capture_schema_manifest(); */",
    { requireManifestCapture: true },
  );
  assert.ok(
    commentBypass.some((v) => v.includes("NO FORCE ROW LEVEL SECURITY")),
  );
  assert.ok(commentBypass.some((v) => v.includes("capture_schema_manifest")));

  const nonTrailing = validateNewMigrationSql(
    "apps/api/drizzle/quills/0099_mid.sql",
    "SELECT quills_migrations.capture_schema_manifest();\nCREATE INDEX idx ON quills.posts(id);",
    { requireManifestCapture: true },
  );
  assert.ok(nonTrailing.some((v) => v.includes("final statement")));

  const allowedContract = validateNewMigrationSql(
    "apps/api/drizzle/0099_contract.sql",
    "-- expand-contract: allow-contract\nALTER TABLE task DROP COLUMN legacy_col;\n",
  );
  assert.deepEqual(allowedContract, []);

  const forbiddenEvenWithContract = validateNewMigrationSql(
    "apps/api/drizzle/0099_bad_contract.sql",
    "-- expand-contract: allow-contract\nDROP TABLE task CASCADE;\nALTER TABLE quills.posts DISABLE ROW LEVEL SECURITY;\n",
  );
  assert.ok(
    forbiddenEvenWithContract.some((v) => v.includes("DROP ... CASCADE")),
  );
  assert.ok(
    forbiddenEvenWithContract.some((v) =>
      v.includes("DISABLE ROW LEVEL SECURITY"),
    ),
  );

  const dir = mkdtempSync(join(tmpdir(), "kaneo-mig-git-"));
  try {
    initTempGitRepo(dir);
    mkdirSync(join(dir, "apps/api/drizzle/meta"), { recursive: true });
    mkdirSync(join(dir, "apps/api/drizzle/quills/meta"), { recursive: true });
    writeFileSync(
      join(dir, "apps/api/drizzle/meta/_journal.json"),
      JSON.stringify({ entries: [{ idx: 0, tag: "0000_init" }] }),
    );
    writeFileSync(join(dir, "apps/api/drizzle/0000_init.sql"), "SELECT 1;");
    writeFileSync(
      join(dir, "apps/api/drizzle/quills/meta/_journal.json"),
      JSON.stringify({ entries: [{ idx: 0, tag: "0000_qinit" }] }),
    );
    writeFileSync(
      join(dir, "apps/api/drizzle/quills/0000_qinit.sql"),
      "SELECT quills_migrations.capture_schema_manifest();",
    );
    execFileSync("git", ["add", "."], { cwd: dir });
    execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: dir });

    // Staged modification of an applied migration + untracked destructive migration.
    writeFileSync(join(dir, "apps/api/drizzle/0000_init.sql"), "SELECT 2;");
    execFileSync("git", ["add", "apps/api/drizzle/0000_init.sql"], {
      cwd: dir,
    });
    writeFileSync(
      join(dir, "apps/api/drizzle/0001_bad.sql"),
      "DROP TABLE task CASCADE;",
    );

    const res = checkMigrations({ rootDir: dir, baseRef: "staging" });
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some((v) =>
        v.includes("applied migration SQL was modified"),
      ),
    );
    assert.ok(res.violations.some((v) => v.includes("DROP ... CASCADE")));
    assert.ok(res.violations.some((v) => v.includes("orphaned SQL")));

    // Journal drift checks.
    const driftDir = mkdtempSync(join(tmpdir(), "kaneo-mig-drift-"));
    try {
      mkdirSync(join(driftDir, "apps/api/drizzle/meta"), { recursive: true });
      writeFileSync(
        join(driftDir, "apps/api/drizzle/meta/_journal.json"),
        JSON.stringify({ entries: [{ idx: 2, tag: "0001_missing" }] }),
      );
      const drift = validateLineageJournal(
        { name: "kaneo-public", dir: "apps/api/drizzle" },
        driftDir,
      );
      assert.ok(drift.some((v) => v.includes("idx=2")));
      assert.ok(drift.some((v) => v.includes("missing SQL file")));
    } finally {
      rmSync(driftDir, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("ratchet integrity check blocks baseline expansion and budget relaxation", () => {
  const dir = mkdtempSync(join(tmpdir(), "kaneo-ratchet-"));
  try {
    initTempGitRepo(dir);
    mkdirSync(join(dir, "scripts/guardrails"), { recursive: true });
    writeFileSync(
      join(dir, "scripts/guardrails/baseline.json"),
      JSON.stringify({
        version: 1,
        entries: { "silent-catch::apps/api/src/a.ts": 1 },
      }),
    );
    writeFileSync(
      join(dir, "scripts/guardrails/budgets.json"),
      JSON.stringify({
        structural: { maxFileLines: 400 },
        sqlQueries: { board: { failMs: 100, forbidSeqScanOn: ["task"] } },
        apiLatency: { samples: 12, burst: { concurrency: 10 } },
      }),
    );
    execFileSync("git", ["add", "."], { cwd: dir });
    execFileSync("git", ["commit", "-q", "-m", "base"], { cwd: dir });

    assert.deepEqual(checkRatchetIntegrity(dir, "staging"), []);

    // Raising rigor floors (samples, concurrency) is stricter and must pass.
    writeFileSync(
      join(dir, "scripts/guardrails/budgets.json"),
      JSON.stringify({
        structural: { maxFileLines: 380 },
        sqlQueries: { board: { failMs: 100, forbidSeqScanOn: ["task"] } },
        apiLatency: { samples: 20, burst: { concurrency: 16 } },
      }),
    );
    assert.deepEqual(checkRatchetIntegrity(dir, "staging"), []);

    // Expand baseline, relax ceiling, lower rigor floor, and change type to null.
    writeFileSync(
      join(dir, "scripts/guardrails/baseline.json"),
      JSON.stringify({
        version: 1,
        entries: { "silent-catch::apps/api/src/a.ts": 2 },
      }),
    );
    writeFileSync(
      join(dir, "scripts/guardrails/budgets.json"),
      JSON.stringify({
        structural: { maxFileLines: null },
        sqlQueries: { board: { failMs: 200, forbidSeqScanOn: [] } },
        apiLatency: { samples: 2, burst: { concurrency: 1 } },
      }),
    );

    const violations = checkRatchetIntegrity(dir, "staging");
    assert.ok(
      violations.some((v) => v.includes("baseline.json increased debt")),
    );
    assert.ok(violations.some((v) => v.includes("changed type")));
    assert.ok(violations.some((v) => v.includes("budgets.json relaxed")));
    assert.ok(
      violations.some((v) => v.includes('weakened floor "apiLatency.samples"')),
    );
    assert.ok(
      violations.some((v) =>
        v.includes('weakened floor "apiLatency.burst.concurrency"'),
      ),
    );
    assert.ok(
      violations.some((v) => v.includes('removed required entry "task"')),
    );

    assert.throws(
      () => runGuardrails({ rootDir: dir, mode: "all", updateBaseline: true }),
      /Refusing to overwrite baseline/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("bundle budget evaluator enforces gzip ceilings and fails closed on empty index.html", () => {
  const dir = mkdtempSync(join(tmpdir(), "kaneo-bundle-test-"));
  try {
    mkdirSync(join(dir, "assets"), { recursive: true });
    writeFileSync(join(dir, "index.html"), "<html></html>");
    assert.throws(() => measureWebDist(dir), /No entry JS assets/);

    writeFileSync(
      join(dir, "index.html"),
      '<script type="module" src="/assets/index.js"></script><link rel="stylesheet" href="/assets/index.css">',
    );
    writeFileSync(join(dir, "assets/index.js"), "console.log('hello');");
    writeFileSync(join(dir, "assets/index.css"), "body { color: red; }");
    const web = measureWebDist(dir);
    assert.ok(web.entryJsGzipBytes > 0);
    assert.ok(web.initialCssGzipBytes > 0);

    const pass = evaluateBundleBudgets(
      { web, widget: { browserJsGzipBytes: 5000 } },
      {
        web: {
          maxEntryJsGzipBytes: 10000,
          maxInitialCssGzipBytes: 10000,
          maxLargestChunkGzipBytes: 10000,
          maxTotalJsGzipBytes: 10000,
        },
        widget: { maxBrowserJsGzipBytes: 15360 },
      },
    );
    assert.equal(pass.ok, true);

    const fail = evaluateBundleBudgets(
      { web, widget: { browserJsGzipBytes: 20000 } },
      {
        web: {
          maxEntryJsGzipBytes: 1,
          maxInitialCssGzipBytes: 10000,
          maxLargestChunkGzipBytes: 10000,
          maxTotalJsGzipBytes: 10000,
        },
        widget: { maxBrowserJsGzipBytes: 15360 },
      },
    );
    assert.equal(fail.ok, false);
    assert.equal(fail.failures.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("ship-check builds profile-specific gate plans", () => {
  const fast = buildPlan({ profile: "fast", withDb: false, withE2e: false });
  assert.equal(fast.length, 3);

  const pr = buildPlan({ profile: "pr", withDb: false, withE2e: false });
  assert.ok(pr.some((step) => step.name.includes("bundle speed budgets")));
  assert.ok(!pr.some((step) => step.name.includes("PostgreSQL query")));

  const prWithDb = buildPlan({ profile: "pr", withDb: true, withE2e: false });
  assert.ok(prWithDb.some((step) => step.name.includes("PostgreSQL query")));
  assert.ok(prWithDb.some((step) => step.name.includes("API latency")));

  const full = buildPlan({ profile: "full", withDb: false, withE2e: false });
  assert.ok(full.some((step) => step.name.includes("Chromium E2E")));
});

test("migration SQL rules catch allow-contract NOT NULL bypass, permissive RLS, missing FORCE RLS, SECURITY DEFINER, and locking DDL", () => {
  const notNullWithContract = validateNewMigrationSql(
    "apps/api/drizzle/0099_notnull.sql",
    "-- expand-contract: allow-contract\nALTER TABLE task ADD COLUMN foo text NOT NULL;\n",
  );
  assert.ok(notNullWithContract.some((v) => v.includes("NOT NULL")));

  const optionalCol = validateNewMigrationSql(
    "apps/api/drizzle/0099_optcol.sql",
    "ALTER TABLE task ALTER title TYPE varchar(200);\nALTER TABLE task RENAME old_name TO new_name;\n",
  );
  assert.ok(optionalCol.some((v) => v.includes("TYPE")));
  assert.ok(optionalCol.some((v) => v.includes("RENAME")));

  const rlsAndDefiner = validateNewMigrationSql(
    "apps/api/drizzle/quills/0099_rls.sql",
    [
      "CREATE TABLE quills.new_items (id text primary key);",
      "CREATE POLICY p1 ON quills.new_items USING (1 = 1) WITH CHECK (true);",
      "CREATE FUNCTION quills.f() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1; $$;",
      "SELECT quills_migrations.capture_schema_manifest();",
    ].join("\n"),
    { requireManifestCapture: true },
  );
  assert.ok(rlsAndDefiner.some((v) => v.includes("FORCE ROW LEVEL SECURITY")));
  assert.ok(rlsAndDefiner.some((v) => v.includes("USING (true / 1=1")));
  assert.ok(rlsAndDefiner.some((v) => v.includes("WITH CHECK (true / 1=1")));
  assert.ok(rlsAndDefiner.some((v) => v.includes("SET search_path")));

  const lockingDdl = validateNewMigrationSql(
    "apps/api/drizzle/0099_locks.sql",
    [
      "CREATE INDEX idx_task_title ON task (title);",
      "DROP INDEX idx_old;",
      "ALTER TABLE task ADD CONSTRAINT fk_proj FOREIGN KEY (project_id) REFERENCES project(id);",
    ].join("\n"),
  );
  assert.ok(lockingDdl.some((v) => v.includes("CREATE INDEX")));
  assert.ok(lockingDdl.some((v) => v.includes("DROP INDEX")));
  assert.ok(lockingDdl.some((v) => v.includes("NOT VALID")));

  const safeDdl = validateNewMigrationSql(
    "apps/api/drizzle/0099_safe.sql",
    [
      "CREATE TABLE fresh_table (id text primary key);",
      "CREATE INDEX idx_fresh ON fresh_table (id);",
      "CREATE INDEX CONCURRENTLY idx_task_title ON task (title);",
      "DROP INDEX CONCURRENTLY idx_old;",
      "ALTER TABLE task ADD CONSTRAINT fk_proj FOREIGN KEY (project_id) REFERENCES project(id) NOT VALID;",
    ].join("\n"),
  );
  assert.deepEqual(safeDdl, []);
});

test("ast-scanner catches c.req.valid() in createRoute middleware, unguarded Drizzle mutations, and obfuscated skips", () => {
  const badRouteCode = `
const r = createRoute({
  method: "post",
  path: "/x",
  middleware: [async (c, next) => { const p = c.req.valid("param"); return next(); }],
});
export async function wipe(db: any) {
  await db.delete(taskTable);
  await db.update(taskTable).set({ status: "done" });
}
`;
  const findings = scanSource(
    "apps/api/src/task/bad-route.ts",
    badRouteCode,
    RELAXED_STRUCTURAL,
  );
  assert.ok(
    findings.some((f) => f.rule === "no-req-valid-in-route-middleware"),
  );
  assert.equal(
    findings.filter((f) => f.rule === "drizzle-mutation-requires-where").length,
    2,
  );

  // Quills singleton RLS table updates are intentionally exempt from drizzle-mutation-requires-where.
  const quillsSafe = scanSource(
    "apps/api/src/quills/settings/update.ts",
    "export async function save(db: any) { await db.update(settings).set({ name: 'a' }); }\n",
    RELAXED_STRUCTURAL,
  );
  assert.equal(
    quillsSafe.filter((f) => f.rule === "drizzle-mutation-requires-where")
      .length,
    0,
  );

  const obfuscatedSkip = `
import { test } from "vite-plus/test";
test.concurrent.skip("hidden skip", () => {});
test.skipIf(!false)("const skip", () => {});
`;
  const skipFindings = scanSource(
    "tests/api/obfuscated.test.ts",
    obfuscatedSkip,
    RELAXED_STRUCTURAL,
  );
  assert.equal(
    skipFindings.filter((f) => f.rule === "no-focused-or-skipped-test").length,
    2,
  );
});
