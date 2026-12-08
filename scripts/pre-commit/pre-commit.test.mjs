import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateCommitMessage } from "./commit-msg.mjs";
import { loadCachedViteConfig, resolveVitePlusTools } from "./config-cache.mjs";
import { parseCachedDiffRawZ, readStagedBlob } from "./git-staged.mjs";
import { runPreCommit } from "./run.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function git(dir, args) {
  return execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function createFixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), "kaneo-precommit-test-"));
  git(dir, ["init", "-q", "-b", "staging"]);
  git(dir, ["config", "user.email", "test@example.com"]);
  git(dir, ["config", "user.name", "Test"]);

  copyFileSync(join(REPO_ROOT, "vite.config.ts"), join(dir, "vite.config.ts"));
  writeFileSync(join(dir, ".gitignore"), "node_modules\n.cache/\n");
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: "fixture", private: true, type: "module" }, null, 2),
  );
  symlinkSync(join(REPO_ROOT, "node_modules"), join(dir, "node_modules"));
  mkdirSync(join(dir, "scripts/guardrails"), { recursive: true });
  writeFileSync(
    join(dir, "scripts/guardrails/baseline.json"),
    JSON.stringify({ version: 1, entries: {} }, null, 2),
  );
  copyFileSync(
    join(REPO_ROOT, "scripts/guardrails/budgets.json"),
    join(dir, "scripts/guardrails/budgets.json"),
  );
  mkdirSync(join(dir, "apps/api/drizzle/meta"), { recursive: true });
  mkdirSync(join(dir, "apps/api/drizzle/quills/meta"), { recursive: true });
  writeFileSync(
    join(dir, "apps/api/drizzle/meta/_journal.json"),
    JSON.stringify({ entries: [{ idx: 0, tag: "0000_init" }] }),
  );
  writeFileSync(join(dir, "apps/api/drizzle/0000_init.sql"), "SELECT 1;\n");
  writeFileSync(
    join(dir, "apps/api/drizzle/quills/meta/_journal.json"),
    JSON.stringify({ entries: [{ idx: 0, tag: "0000_qinit" }] }),
  );
  writeFileSync(
    join(dir, "apps/api/drizzle/quills/0000_qinit.sql"),
    "SELECT quills_migrations.capture_schema_manifest();\n",
  );
  writeFileSync(join(dir, "README.md"), "# Fixture\n");

  git(dir, ["add", "."]);
  git(dir, ["commit", "-q", "-m", "chore: initial fixture"]);
  return dir;
}

test("parseCachedDiffRawZ classifies regular files, deletions, symlinks, and gitlinks", () => {
  const raw = [
    ":100644 100644 aaaa bbbb M",
    "apps/api/src/clean.ts",
    ":000000 100755 0000 cccc A",
    "apps/api/src/new file.ts",
    ":100644 000000 dddd 0000 D",
    "apps/api/drizzle/0000_old.sql",
    ":000000 120000 0000 eeee A",
    "apps/api/src/link.ts",
    ":000000 160000 0000 ffff A",
    "vendor/submod",
    "",
  ].join("\0");

  const parsed = parseCachedDiffRawZ(raw);
  assert.deepEqual(parsed.addedOrModified, [
    "apps/api/src/clean.ts",
    "apps/api/src/new file.ts",
  ]);
  assert.deepEqual(parsed.deleted, ["apps/api/drizzle/0000_old.sql"]);
  assert.equal(parsed.allTouched.length, 5);
});

test("runPreCommit handles dot-directories, ignored files, and tab-indented dot-JSON parity", async () => {
  const dir = createFixtureRepo();
  try {
    const empty = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(empty.ok, true);
    assert.equal(empty.stagedCount, 0);

    // Stage ignored dot-directory files + ignored root configs.
    mkdirSync(join(dir, ".github/workflows"), { recursive: true });
    mkdirSync(join(dir, "packages/widget/.storybook"), { recursive: true });
    mkdirSync(join(dir, "apps/web/src"), { recursive: true });
    const rawCiYaml = "name:   CI  \non:   push\n";
    writeFileSync(join(dir, ".github/workflows/ci.yml"), rawCiYaml);
    writeFileSync(
      join(dir, "packages/widget/.storybook/tsconfig.json"),
      '{"compilerOptions":  {}}\n',
    );
    writeFileSync(join(dir, "README.md"), "# Updated   \n");
    writeFileSync(
      join(dir, "apps/web/src/routeTree.gen.ts"),
      "const unused=1\n",
    );
    // Stage dot-directory JSON that MUST get tab override (not spaces).
    mkdirSync(join(dir, ".vscode"), { recursive: true });
    writeFileSync(
      join(dir, ".vscode/settings.json"),
      '{\n  "editor.tabSize": 2,\n  "files.trimTrailingWhitespace": true\n}\n',
    );
    writeFileSync(
      join(dir, ".mcp.json"),
      '{\n  "mcpServers": {\n    "demo": {}\n  }\n}\n',
    );
    git(dir, [
      "add",
      ".github/workflows/ci.yml",
      "packages/widget/.storybook/tsconfig.json",
      "README.md",
      "apps/web/src/routeTree.gen.ts",
      ".vscode/settings.json",
      ".mcp.json",
    ]);

    const res = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(res.ok, true);
    assert.equal(res.fmt.checked, 2);
    assert.equal(res.lint.checked, 0);
    // Ignored YAML must NOT be rewritten.
    assert.equal(
      readFileSync(join(dir, ".github/workflows/ci.yml"), "utf8"),
      rawCiYaml,
    );
    // Dot-path JSON must be formatted with TABS (matching vite.config.ts override).
    assert.ok(
      readStagedBlob(dir, ".vscode/settings.json").includes(
        '\t"editor.tabSize"',
      ),
    );
    assert.ok(readStagedBlob(dir, ".mcp.json").includes('\t"mcpServers"'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runPreCommit auto-formats and re-stages fully staged TS and JSON files", async () => {
  const dir = createFixtureRepo();
  try {
    mkdirSync(join(dir, "apps/api/src"), { recursive: true });
    writeFileSync(
      join(dir, "apps/api/src/sample.ts"),
      "export   const   answer=42\n",
    );
    writeFileSync(join(dir, "data.json"), '{\n  "alpha": 1,\n  "beta": 2\n}\n');
    git(dir, ["add", "apps/api/src/sample.ts", "data.json"]);

    const res = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(res.ok, true);
    assert.deepEqual(res.fmt.fixed.sort(), [
      "apps/api/src/sample.ts",
      "data.json",
    ]);

    const stagedTs = readStagedBlob(dir, "apps/api/src/sample.ts");
    const stagedJson = readStagedBlob(dir, "data.json");
    assert.equal(stagedTs, "export const answer = 42;\n");
    assert.equal(
      readFileSync(join(dir, "apps/api/src/sample.ts"), "utf8"),
      stagedTs,
    );
    assert.ok(stagedJson.includes('\t"alpha": 1'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runPreCommit isolates partially staged files and blocks staged-then-deleted-on-disk bypasses", async () => {
  const dir = createFixtureRepo();
  try {
    mkdirSync(join(dir, "apps/api/src"), { recursive: true });
    const target = "apps/api/src/partial.ts";
    writeFileSync(join(dir, target), "export const clean = 1;\n");
    git(dir, ["add", target]);
    const dirtyWorktree =
      "export   const   clean=1;\nconst unused=2;\nconsole.log(unused);\n";
    writeFileSync(join(dir, target), dirtyWorktree);

    const cleanStagedRes = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(cleanStagedRes.ok, true);
    assert.equal(readFileSync(join(dir, target), "utf8"), dirtyWorktree);

    // Stage an unformatted blob while keeping a different unstaged edit.
    writeFileSync(join(dir, target), "export   const   badFmt=1\n");
    git(dir, ["add", target]);
    writeFileSync(join(dir, target), "export const unstagedMarker = 99;\n");

    const badFmtRes = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(badFmtRes.ok, false);
    assert.ok(badFmtRes.fmt.errors.some((e) => e.includes("partially staged")));
    assert.equal(
      readFileSync(join(dir, target), "utf8"),
      "export const unstagedMarker = 99;\n",
    );

    // Stage a formatted blob with lint + guardrail violations, then DELETE it from disk (AD/MD).
    writeFileSync(
      join(dir, target),
      'export function bypass() {\n  try {\n    return eval("1");\n  } catch {}\n  return 0;\n}\n',
    );
    git(dir, ["add", target]);
    rmSync(join(dir, target));

    const deletedWorktreeRes = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(deletedWorktreeRes.ok, false);
    assert.equal(deletedWorktreeRes.lint.ok, false);
    assert.equal(deletedWorktreeRes.guardrails.ok, false);
    assert.ok(
      deletedWorktreeRes.guardrails.regressions.some(
        (r) => r.rule === "silent-catch",
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runPreCommit enforces Oxlint rules, plugin, root-scoped overrides, dash filenames, and cache invalidation", async () => {
  const dir = createFixtureRepo();
  try {
    const tools = resolveVitePlusTools(dir);
    const firstLoad = await loadCachedViteConfig(dir, tools);
    assert.equal(firstLoad.cacheHit, false);
    const secondLoad = await loadCachedViteConfig(dir, tools);
    assert.equal(secondLoad.cacheHit, true);

    const prevCfg = readFileSync(join(dir, "vite.config.ts"), "utf8");
    writeFileSync(join(dir, "vite.config.ts"), `// cache-bust\n${prevCfg}`);
    const thirdLoad = await loadCachedViteConfig(dir, tools);
    assert.equal(thirdLoad.cacheHit, false);
    writeFileSync(join(dir, "vite.config.ts"), prevCfg);

    // Dash-prefixed filename must NOT be parsed as an oxlint flag.
    mkdirSync(join(dir, "apps/api/src"), { recursive: true });
    writeFileSync(join(dir, "--ignore-pattern=*.ts"), "export const ok = 1;\n");
    writeFileSync(join(dir, "apps/api/src/bad.ts"), "const unused = 1;\n");
    git(dir, ["add", "--", "--ignore-pattern=*.ts", "apps/api/src/bad.ts"]);

    const dashRes = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(dashRes.ok, false);
    assert.equal(dashRes.lint.ok, false);

    // Reset and verify vite-plus/prefer-vite-plus-imports JS plugin.
    git(dir, [
      "reset",
      "-q",
      "HEAD",
      "--",
      "--ignore-pattern=*.ts",
      "apps/api/src/bad.ts",
    ]);
    rmSync(join(dir, "--ignore-pattern=*.ts"));
    rmSync(join(dir, "apps/api/src/bad.ts"));
    writeFileSync(
      join(dir, "apps/api/src/bad-import.ts"),
      'import { describe } from "vitest";\nexport const d = describe;\n',
    );
    git(dir, ["add", "apps/api/src/bad-import.ts"]);

    const badPluginRes = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(badPluginRes.ok, false);
    assert.ok(badPluginRes.lint.output.includes("prefer-vite-plus-imports"));

    // Verify override applies ONLY to root scripts/release/*.mjs and NOT nested copies.
    git(dir, ["reset", "-q", "HEAD", "apps/api/src/bad-import.ts"]);
    rmSync(join(dir, "apps/api/src/bad-import.ts"));
    const templateFixture = `export const template = "$${"{nextRelease.version}"}";\n`;
    mkdirSync(join(dir, "scripts/release"), { recursive: true });
    writeFileSync(join(dir, "scripts/release/demo.mjs"), templateFixture);
    git(dir, ["add", "scripts/release/demo.mjs"]);

    const rootOverrideRes = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(rootOverrideRes.ok, true);

    mkdirSync(join(dir, "apps/api/src/scripts/release"), { recursive: true });
    writeFileSync(
      join(dir, "apps/api/src/scripts/release/demo.mjs"),
      templateFixture,
    );
    git(dir, ["add", "apps/api/src/scripts/release/demo.mjs"]);
    const nestedOverrideRes = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(nestedOverrideRes.ok, false);
    assert.equal(nestedOverrideRes.lint.ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runPreCommit enforces git-index honesty for AST, baseline/budgets ratchet, and Drizzle migrations", async () => {
  const dir = createFixtureRepo();
  try {
    // Unstaged baseline.json edit must NOT exempt a staged AST regression.
    mkdirSync(join(dir, "apps/api/src"), { recursive: true });
    writeFileSync(
      join(dir, "apps/api/src/silent.ts"),
      "export function risky() {\n  try {\n    return 1;\n  } catch {}\n  return 0;\n}\n",
    );
    git(dir, ["add", "apps/api/src/silent.ts"]);
    writeFileSync(
      join(dir, "scripts/guardrails/baseline.json"),
      JSON.stringify({
        version: 1,
        entries: { "silent-catch::apps/api/src/silent.ts": 1 },
      }),
    );

    const astFail = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(astFail.ok, false);
    assert.ok(
      astFail.guardrails.regressions.some((r) => r.rule === "silent-catch"),
    );
    git(dir, ["checkout", "--", "scripts/guardrails/baseline.json"]);
    git(dir, ["reset", "-q", "HEAD", "apps/api/src/silent.ts"]);
    rmSync(join(dir, "apps/api/src/silent.ts"));

    // Forgot-to-stage _journal.json when staging new migration SQL MUST fail.
    writeFileSync(
      join(dir, "apps/api/drizzle/0001_add.sql"),
      "CREATE INDEX CONCURRENTLY idx_a ON task(id);\n",
    );
    writeFileSync(
      join(dir, "apps/api/drizzle/meta/_journal.json"),
      JSON.stringify({
        entries: [
          { idx: 0, tag: "0000_init" },
          { idx: 1, tag: "0001_add" },
        ],
      }),
    );
    git(dir, ["add", "apps/api/drizzle/0001_add.sql"]);
    const missingJournalStage = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(missingJournalStage.ok, false);
    assert.ok(
      missingJournalStage.guardrails.migrationViolations.some((v) =>
        v.includes("orphaned SQL"),
      ),
    );

    // Stage _journal.json too + leave an untracked WIP SQL file on disk: MUST pass!
    git(dir, ["add", "apps/api/drizzle/meta/_journal.json"]);
    writeFileSync(join(dir, "apps/api/drizzle/0099_wip.sql"), "SELECT 1;\n");
    const validMig = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(validMig.ok, true);
    rmSync(join(dir, "apps/api/drizzle/0099_wip.sql"));
    git(dir, ["reset", "-q", "HEAD", "apps/api/drizzle"]);
    git(dir, ["checkout", "--", "apps/api/drizzle/meta/_journal.json"]);
    rmSync(join(dir, "apps/api/drizzle/0001_add.sql"));

    // Deleting baseline.json must be caught by ratchet check.
    git(dir, ["rm", "-q", "scripts/guardrails/baseline.json"]);
    const deletedRatchet = await runPreCommit({
      rootDir: dir,
      base: "staging",
    });
    assert.equal(deletedRatchet.ok, false);
    assert.ok(
      deletedRatchet.guardrails.ratchetViolations.some((v) =>
        v.includes("baseline.json was deleted"),
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runPreCommit validates staged i18n index snapshot (catches unstaged sibling locale fixes)", async () => {
  const dir = createFixtureRepo();
  try {
    mkdirSync(join(dir, "scripts/i18n"), { recursive: true });
    copyFileSync(
      join(REPO_ROOT, "scripts/i18n/check.mjs"),
      join(dir, "scripts/i18n/check.mjs"),
    );
    copyFileSync(
      join(REPO_ROOT, "scripts/i18n/shared.mjs"),
      join(dir, "scripts/i18n/shared.mjs"),
    );
    mkdirSync(join(dir, "i18n"), { recursive: true });
    writeFileSync(
      join(dir, "i18n/en-US.json"),
      `${JSON.stringify({ common: { ok: "OK" } }, null, "\t")}\n`,
    );
    writeFileSync(
      join(dir, "i18n/de-DE.json"),
      `${JSON.stringify({ common: { ok: "OK" } }, null, "\t")}\n`,
    );
    git(dir, ["add", "i18n/en-US.json", "i18n/de-DE.json"]);
    git(dir, ["commit", "-q", "-m", "chore: seed locales"]);

    // Update both on disk, but stage ONLY en-US.json -> index is out of sync, MUST fail!
    writeFileSync(
      join(dir, "i18n/en-US.json"),
      `${JSON.stringify({ common: { ok: "OK", extra: "Extra" } }, null, "\t")}\n`,
    );
    writeFileSync(
      join(dir, "i18n/de-DE.json"),
      `${JSON.stringify({ common: { ok: "OK", extra: "Extra" } }, null, "\t")}\n`,
    );
    git(dir, ["add", "i18n/en-US.json"]);

    const failRes = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.i18n.ran, true);
    assert.equal(failRes.i18n.ok, false);

    // Stage de-DE.json too -> index now matches, MUST pass!
    git(dir, ["add", "i18n/de-DE.json"]);
    const passRes = await runPreCommit({ rootDir: dir, base: "staging" });
    assert.equal(passRes.ok, true);
    assert.equal(passRes.i18n.ran, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("vp config prepare script exits 0 under VP_GIT_HOOKS=0 even when git is absent from PATH", () => {
  const vpBin = join(REPO_ROOT, "node_modules/.bin/vp");
  const res = spawnSync(
    process.execPath,
    [
      resolve(REPO_ROOT, "node_modules/vite-plus/dist/config/bin.js"),
      "config",
      "--hooks-dir",
      ".husky",
      "--no-agent",
    ],
    {
      cwd: REPO_ROOT,
      env: { PATH: "/nonexistent", VP_GIT_HOOKS: "0", HUSKY: "0" },
      encoding: "utf8",
    },
  );
  assert.equal(
    res.status,
    0,
    `Expected vp config to exit 0 with VP_GIT_HOOKS=0 and no git (${vpBin}), got ${res.status}: ${res.stdout}${res.stderr}`,
  );
});

test("commit-msg validator matches @commitlint/lint on conventional, edge-case, invalid, and ignored messages", async () => {
  const req = createRequire(join(REPO_ROOT, "package.json"));
  const cliReq = createRequire(req.resolve("@commitlint/cli/package.json"));
  const [lintMod, loadMod] = await Promise.all([
    import(cliReq.resolve("@commitlint/lint")),
    import(cliReq.resolve("@commitlint/load")),
  ]);
  const commitlint = lintMod.default?.default ?? lintMod.default;
  const load = loadMod.default?.default ?? loadMod.default;
  const loaded = await load({}, { cwd: REPO_ROOT });

  const cases = [
    "feat(pre-commit): speed up git hooks",
    "fix: handle partially staged files safely",
    "feat(api)!: drop legacy endpoint",
    "chore(deps): bump oxlint",
    "docs: explain pre-commit pipeline\n\nShort explanatory body line.",
    "feat: keep API acronyms like OAuth working",
    "feat: 2FA support",
    "feat: `API` helper",
    'feat: "API" helper',
    "feat: 'FOO' helper",
    "\n\nfeat: leading blank lines",
    "feat: valid body URL\n\nSee https://github.com/PlaybookMediaLLC/kaneo/pull/413/files#diff-0123456789abcdef0123456789abcdef0123456789abcdef",
    "feat: Fix OAuth flow",
    "feat: Add API support",
    "feat: OAuth login",
    "fix: Fix (Something)",
    "bad commit message without type",
    "Feat: uppercase type",
    "unknown: unsupported type",
    "feat: ",
    "feat: Sentence case subject",
    "feat: Start Case Subject",
    "feat: PascalCase",
    "feat: UPPERCASE SUBJECT",
    "feat: ends with a period.",
    `feat: ${"a".repeat(100)}`,
    " feat: leading space",
    `feat: valid header\n\n${"x".repeat(105)}`,
    "Merge pull request #413 from PlaybookMediaLLC/ci/quality-typecheck-memory",
    "Merge branch 'staging' into feat/fast-hooks",
    'Revert "feat: something"',
    "fixup! feat: original commit",
    "squash! fix: bug",
    "chore(release): 2.50.0 [skip ci]",
    "feat: valid with git comments\n# Please enter the commit message\n# ------------------------ >8 ------------------------\n# diff line that is way longer than one hundred characters to confirm scissors stripping works cleanly",
  ];

  for (const message of cases) {
    const fast = validateCommitMessage(message);
    const cleaned = message
      .replace(/\r\n/g, "\n")
      .split("# ------------------------ >8 ------------------------")[0]
      .split("\n")
      .filter((line) => !line.startsWith("#"))
      .join("\n")
      .replace(/^\n+/, "")
      .trimEnd();
    const expected = await commitlint(cleaned, loaded.rules, {
      parserOpts: loaded.parserPreset?.parserOpts,
      defaultIgnores: true,
    });
    assert.equal(
      fast.valid,
      expected.valid,
      `Parity mismatch for message ${JSON.stringify(message)}: fast=${fast.valid} (${fast.errors.join("; ")}), commitlint=${expected.valid} (${expected.errors.map((e) => e.message).join("; ")})`,
    );
  }
});
