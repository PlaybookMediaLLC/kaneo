import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { formatEvidenceMarkdown } from "../pr-video-evidence/markdown.mjs";
import {
  buildPagesPreviewUrl,
  collectBundleAndLatencySummary,
  collectImpactSummary,
  collectMigrationPreview,
  DASHBOARD_MARKER,
  deriveTouchedDomains,
  evaluateVideoEvidenceStatus,
  findStickyCommentId,
  parseCliArgs,
  renderDashboardMarkdown,
  sanitizePagesBranch,
} from "./pr-dashboard.mjs";

const REPO_ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

function makeTempDir(prefix = "pr-dashboard-test-") {
  return mkdtempSync(join(tmpdir(), prefix));
}

function makeValidEvidenceManifest(overrides = {}) {
  return {
    schemaVersion: 1,
    mode: "video",
    repository: "PlaybookMediaLLC/albus",
    branch: "feat/pr-dashboard",
    commitSha: "a".repeat(40),
    pullRequest: 42,
    capturedAt: new Date().toISOString(),
    app: "web",
    route: "/dashboard",
    environment: "isolated demo environment",
    acceptanceCriteria: [
      { id: "AC-1", description: "Dashboard renders cleanly", verified: true },
    ],
    assertions: { passed: 12, failed: 0, skipped: 0 },
    review: {
      reviewers: ["ponytail-review", "security-review"],
      soleAuthorReview: false,
      blockingOpen: 0,
      summary: "Independent review passed with zero blocking issues.",
    },
    video: {
      url: "https://cdn.example.com/videos/pr-42.mp4",
      videoCodec: "h264",
      audioCodec: "aac",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 45,
      ttsProvider: "kokoro",
    },
    ...overrides,
  };
}

test("sanitizePagesBranch normalizes, trims, and bounds Cloudflare Pages slugs", () => {
  assert.equal(
    sanitizePagesBranch("feat/PR_Dashboard--v2"),
    "feat-pr-dashboard-v2",
  );
  assert.equal(sanitizePagesBranch("---UPPER/Case---"), "upper-case");
  assert.equal(
    sanitizePagesBranch(
      "feat/really-long-branch-name-that-exceeds-cloudflare-limit",
    ),
    "feat-really-long-branch-name",
  );
  assert.ok(
    sanitizePagesBranch("feat/1234567890123456789012-tail").length <= 28,
  );
  assert.equal(
    sanitizePagesBranch("feat/1234567890123456789012-tail").endsWith("-"),
    false,
  );
  assert.equal(sanitizePagesBranch("///"), "");
  assert.equal(
    buildPagesPreviewUrl("feat/Landing_Page"),
    "https://feat-landing-page.albus-www.pages.dev",
  );
  assert.equal(buildPagesPreviewUrl("///"), null);
});

test("collectMigrationPreview detects Kaneo/Quills SQL, counts DDL, and flags destructive ops", () => {
  const dir = makeTempDir();
  try {
    mkdirSync(join(dir, "apps/api/drizzle/quills"), { recursive: true });
    const safeFile = "apps/api/drizzle/0100_add_index.sql";
    const destructiveFile = "apps/api/drizzle/quills/0020_cleanup.sql";
    writeFileSync(
      join(dir, safeFile),
      [
        "-- DROP TABLE should be ignored in comments",
        "CREATE TABLE demo (id text primary key);",
        "--> statement-breakpoint",
        "ALTER TABLE demo ADD COLUMN label text;",
        "ALTER TABLE demo DROP CONSTRAINT old_check;",
      ].join("\n"),
    );
    writeFileSync(
      join(dir, destructiveFile),
      [
        "/* TRUNCATE in block comment is ignored */",
        "ALTER TABLE quills.posts DROP COLUMN legacy_slug;",
        "DROP TABLE IF EXISTS quills.old_cache;",
        "TRUNCATE TABLE quills.temp_events;",
      ].join("\n"),
    );

    const preview = collectMigrationPreview(
      [
        safeFile,
        destructiveFile,
        { filename: "apps/api/drizzle/0001_removed.sql", status: "removed" },
        "apps/api/src/index.ts",
      ],
      dir,
    );

    assert.equal(preview.migrations.length, 2);
    assert.equal(preview.hasDestructive, true);
    assert.equal(preview.totalDdl, 6);

    assert.deepEqual(preview.migrations[0], {
      file: safeFile,
      schema: "kaneo",
      ddlCount: 3,
      destructive: [],
    });
    assert.deepEqual(preview.migrations[1], {
      file: destructiveFile,
      schema: "quills",
      ddlCount: 3,
      destructive: ["DROP TABLE", "DROP COLUMN", "TRUNCATE"],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("collectImpactSummary integrates with verification change-impact and handles fallback", () => {
  const docsImpact = collectImpactSummary(REPO_ROOT, null, ["README.md"]);
  assert.equal(docsImpact.tier, 0);
  assert.equal(docsImpact.reason, "runtime-neutral-docs");
  assert.deepEqual(docsImpact.impactedGoldenPaths, []);

  const infraImpact = collectImpactSummary(REPO_ROOT, null, [
    ".github/workflows/pr-dashboard.yml",
    "apps/api/src/quills/boards.ts",
  ]);
  assert.equal(infraImpact.tier, 3);
  assert.ok(infraImpact.impactedGoldenPaths.length > 0);
  assert.deepEqual(infraImpact.touchedDomains, ["ci-infra", "quills-api"]);

  const emptyDir = makeTempDir();
  try {
    const fallback = collectImpactSummary(emptyDir, null, [
      "apps/www/page.tsx",
    ]);
    assert.equal(fallback.tier, 3);
    assert.equal(fallback.reason, "impact-unavailable");
    assert.deepEqual(fallback.touchedDomains, ["www"]);
  } finally {
    rmSync(emptyDir, { recursive: true, force: true });
  }
});

test("deriveTouchedDomains classifies workspace areas consistently", () => {
  assert.deepEqual(
    deriveTouchedDomains([
      "apps/api/src/quills/posts.ts",
      "apps/api/src/task/index.ts",
      "apps/web/src/App.tsx",
      "apps/www/app/page.tsx",
      "packages/widget/src/index.ts",
      ".github/workflows/ci.yml",
      "charts/kaneo/values.yaml",
    ]),
    ["api", "ci-infra", "deploy", "quills-api", "web", "widget", "www"],
  );
});

test("collectBundleAndLatencySummary reads budgets.json and optional cached reports", () => {
  const live = collectBundleAndLatencySummary(REPO_ROOT, [
    "apps/web/src/main.tsx",
    "apps/api/src/index.ts",
  ]);
  assert.equal(live.budgets.web.maxEntryJsGzipBytes, 245760);
  assert.equal(live.budgets.widget.maxBrowserJsGzipBytes, 15360);
  assert.equal(live.touched.webBundle, true);
  assert.equal(live.touched.widgetBundle, false);
  assert.equal(live.touched.apiHotPath, true);

  const dir = makeTempDir();
  try {
    mkdirSync(join(dir, "scripts/guardrails"), { recursive: true });
    mkdirSync(join(dir, ".cache"), { recursive: true });
    writeFileSync(
      join(dir, "scripts/guardrails/budgets.json"),
      JSON.stringify({
        bundle: {
          web: { maxEntryJsGzipBytes: 204800 },
          widget: { maxBrowserJsGzipBytes: 10240 },
        },
        apiLatency: {
          endpoints: { health: { p95FailMs: 150 }, board: { p95FailMs: 300 } },
          burst: { p95FailMs: 600 },
        },
      }),
    );
    writeFileSync(
      join(dir, ".cache/bundle-report.json"),
      JSON.stringify({
        web: { entryJsGzipBytes: 102400 },
        widget: { browserJsGzipBytes: 5120 },
      }),
    );
    writeFileSync(
      join(dir, ".cache/latency-report.json"),
      JSON.stringify({ p95Ms: 88 }),
    );
    const summary = collectBundleAndLatencySummary(dir, [
      "packages/widget/src/browser.ts",
    ]);
    assert.equal(summary.touched.widgetBundle, true);
    assert.equal(summary.reports.bundle.web.entryJsGzipBytes, 102400);
    assert.equal(summary.reports.latency.p95Ms, 88);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("evaluateVideoEvidenceStatus reports missing, valid, stale, and incomplete states", () => {
  const missing = evaluateVideoEvidenceStatus("Regular PR description");
  assert.equal(missing.status, "missing");
  assert.equal(missing.valid, false);

  const manifest = makeValidEvidenceManifest();
  const body = formatEvidenceMarkdown(manifest);

  const valid = evaluateVideoEvidenceStatus(body, {
    repository: manifest.repository,
    branch: manifest.branch,
    headSha: manifest.commitSha,
    pullRequest: manifest.pullRequest,
  });
  assert.equal(valid.status, "pass");
  assert.equal(valid.valid, true);
  assert.equal(valid.mode, "video");
  assert.equal(valid.videoUrl, "https://cdn.example.com/videos/pr-42.mp4");

  const stale = evaluateVideoEvidenceStatus(body, {
    repository: manifest.repository,
    branch: manifest.branch,
    headSha: "b".repeat(40),
    pullRequest: manifest.pullRequest,
  });
  assert.equal(stale.status, "stale");
  assert.equal(stale.valid, false);

  const incomplete = evaluateVideoEvidenceStatus(
    formatEvidenceMarkdown(
      makeValidEvidenceManifest({
        review: {
          reviewers: [],
          soleAuthorReview: true,
          blockingOpen: 1,
          summary: "",
        },
      }),
    ),
    {
      repository: manifest.repository,
      branch: manifest.branch,
      headSha: manifest.commitSha,
      pullRequest: manifest.pullRequest,
    },
  );
  assert.equal(incomplete.status, "incomplete");
  assert.equal(incomplete.valid, false);
});

test("findStickyCommentId locates single comment by DASHBOARD_MARKER idempotently", () => {
  assert.equal(findStickyCommentId([]), null);
  assert.equal(
    findStickyCommentId([
      { id: 1, body: null },
      { id: 2, body: "LGTM" },
    ]),
    null,
  );
  assert.equal(
    findStickyCommentId([
      { id: 10, body: "Review note" },
      {
        id: 42,
        body: `${DASHBOARD_MARKER}\n## Albus PR Engineering Dashboard`,
      },
      { id: 99, body: `${DASHBOARD_MARKER}\nduplicate` },
    ]),
    42,
  );
});

test("renderDashboardMarkdown formats all sections, preview URL, and destructive warnings", () => {
  const md = renderDashboardMarkdown({
    branch: "feat/New_Marketing_Site",
    headSha: "1234567890abcdef1234567890abcdef12345678",
    timestamp: "2026-12-14T15:30:00Z",
    wwwTouched: true,
    impact: {
      tier: 2,
      reason: "golden-path-impacted",
      touchedDomains: ["api", "www"],
      impactedGoldenPaths: [
        "gp-1",
        "gp-2",
        "gp-3",
        "gp-4",
        "gp-5",
        "gp-6",
        "gp-7",
        "gp-8",
        "gp-9",
      ],
      impactedInvariants: ["inv-1", "inv-2"],
      impactedSpecs: ["spec-1"],
    },
    migrations: {
      hasDestructive: true,
      totalDdl: 2,
      migrations: [
        {
          file: "apps/api/drizzle/0101_drop.sql",
          schema: "kaneo",
          ddlCount: 2,
          destructive: ["DROP TABLE"],
        },
      ],
    },
    budgets: {
      budgets: {
        web: { maxEntryJsGzipBytes: 245760 },
        widget: { maxBrowserJsGzipBytes: 15360 },
        apiLatency: {
          endpoints: { health: { p95FailMs: 150 }, search: { p95FailMs: 350 } },
          burst: { p95FailMs: 600 },
        },
      },
      touched: { webBundle: true, widgetBundle: false, apiHotPath: true },
      reports: {
        bundle: {
          web: { entryJsGzipBytes: 122880 },
          widget: { browserJsGzipBytes: 8192 },
        },
        latency: { p95Ms: 95 },
      },
    },
    video: {
      status: "pass",
      valid: true,
      mode: "video",
      videoUrl: "https://cdn.example.com/pr.mp4",
      errors: [],
    },
  });

  assert.ok(md.startsWith(`${DASHBOARD_MARKER}\n`));
  assert.match(md, /https:\/\/feat-new-marketing-site\.albus-www\.pages\.dev/);
  assert.match(md, /\*\*Tier 2\*\*/);
  assert.match(md, /\+1 more/);
  assert.match(md, /> \[!WARNING\]/);
  assert.match(md, /⚠️ DROP TABLE/);
  assert.match(md, /<= 240\.0 KB \| 120\.0 KB \| Touched/);
  assert.match(md, /150–350 ms \(burst <= 600 ms\) \| 95 ms \| Touched/);
  assert.match(
    md,
    /✅ Valid \(mode: `video` · \[Watch video\]\(https:\/\/cdn\.example\.com\/pr\.mp4\)\)/,
  );
  assert.match(md, /1234567890abcdef1234567890abcdef12345678/);
  assert.match(md, /2026-12-14T15:30:00Z/);

  const noWww = renderDashboardMarkdown({
    branch: "fix/api-only",
    headSha: "deadbeef",
    timestamp: "2026-12-14T15:30:00Z",
    wwwTouched: false,
    impact: {
      tier: 1,
      reason: "localized",
      touchedDomains: [],
      impactedGoldenPaths: [],
    },
    migrations: { migrations: [], hasDestructive: false, totalDdl: 0 },
    budgets: { budgets: {}, touched: {}, reports: {} },
    video: {
      status: "missing",
      valid: false,
      errors: ["Missing evidence block."],
    },
  });
  assert.doesNotMatch(noWww, /albus-www\.pages\.dev/);
  assert.match(noWww, /No new SQL migrations detected\./);
  assert.match(noWww, /⏳ Missing/);
  assert.match(noWww, /Next step:.*Missing evidence block\./);
});

test("parseCliArgs parses kebab-case flags and CLI writes output file cleanly", () => {
  assert.deepEqual(
    parseCliArgs([
      "--base",
      "abc",
      "--head",
      "def",
      "--branch",
      "feat/x",
      "--pr-body-file",
      "p.md",
    ]),
    { base: "abc", head: "def", branch: "feat/x", prBodyFile: "p.md" },
  );
  const dir = makeTempDir();
  try {
    const outFile = join(dir, "out/dashboard.md");
    const run = spawnSync(
      process.execPath,
      [
        "scripts/ci/pr-dashboard.mjs",
        "--branch",
        "feat/cli-smoke",
        "--head",
        "deadbeef",
        "--output",
        outFile,
      ],
      { cwd: REPO_ROOT, encoding: "utf8" },
    );
    assert.equal(run.status, 0, run.stderr);
    const rendered = readFileSync(outFile, "utf8");
    assert.ok(rendered.startsWith(`${DASHBOARD_MARKER}\n`));
    assert.match(rendered, /deadbeef/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("pr-dashboard workflow adheres to security, fork-safety, and SHA-pinning rules", () => {
  const raw = readFileSync(
    join(REPO_ROOT, ".github/workflows/pr-dashboard.yml"),
    "utf8",
  );
  const doc = parseYaml(raw);

  assert.ok(doc.on?.pull_request, "must trigger on pull_request");
  assert.equal(
    doc.on?.pull_request_target,
    undefined,
    "must never use pull_request_target",
  );
  assert.deepEqual(doc.on.pull_request.types, [
    "opened",
    "synchronize",
    "reopened",
    "edited",
  ]);
  assert.deepEqual(doc.permissions, {});

  const job = doc.jobs["pr-dashboard"];
  assert.equal(job["timeout-minutes"], 10);
  assert.deepEqual(job.permissions, {
    contents: "read",
    "pull-requests": "write",
  });
  assert.equal(job["continue-on-error"], undefined);

  for (const step of job.steps) {
    assert.equal(step["continue-on-error"], undefined);
    if (step.uses) {
      assert.match(
        step.uses,
        /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_./-]+@[0-9a-f]{40}$/,
        `action must be pinned to a 40-char SHA: ${step.uses}`,
      );
    }
    if (typeof step.run === "string") {
      assert.doesNotMatch(
        step.run,
        /\$\{\{\s*github\.event\./,
        `must not interpolate github.event.* in run: ${step.name}`,
      );
    }
  }

  const upsertStep = job.steps.find((s) => /upsert sticky/i.test(s.name ?? ""));
  assert.ok(upsertStep, "must have sticky comment upsert step");
  assert.match(String(upsertStep.if ?? ""), /fork == false/);
});
