#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stripSqlComments } from "../guardrails/sql-strip.mjs";
import { validatePrBody } from "../pr-video-evidence/validate-pr.mjs";
import { analyzeChangeImpact } from "../verification/change-impact.mjs";

export const DASHBOARD_MARKER = "<!-- albus-pr-dashboard -->";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DDL_RE = /^\s*(?:CREATE|ALTER|DROP|TRUNCATE|COMMENT|GRANT|REVOKE)\b/i;
const DROP_COL =
  /\bDROP\s+COLUMN\b|\bALTER\s+TABLE\b[^;]*\bDROP\s+(?!CONSTRAINT|INDEX|POLICY|TRIGGER|RULE|DEFAULT|NOT|IDENTITY|EXPRESSION)\b(?:IF\s+EXISTS\s+)?["a-z_]/i;
const DESTRUCTIVE = [
  ["DROP TABLE", /\bDROP\s+TABLE\b/i],
  ["DROP COLUMN", DROP_COL],
  ["TRUNCATE", /\bTRUNCATE\b/i],
];
const BADGES = {
  pass: "✅ Valid",
  stale: "⚠️ Stale commit SHA",
  incomplete: "⚠️ Incomplete",
  missing: "⏳ Missing",
};
const esc = (v) => String(v ?? "").replace(/[|\r\n`]/g, " ");
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
const readJson = (p) => {
  try {
    return p && existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
  } catch {
    return null;
  }
};

export function sanitizePagesBranch(branch) {
  const clean = String(branch ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean.slice(0, 28).replace(/-+$/g, "");
}

export function buildPagesPreviewUrl(branch) {
  const slug = sanitizePagesBranch(branch);
  return slug ? `https://${slug}.albus-www.pages.dev` : null;
}

export function findStickyCommentId(comments) {
  const match = (comments ?? []).find((c) =>
    String(c?.body ?? "").includes(DASHBOARD_MARKER),
  );
  return match?.id ?? null;
}

export function collectMigrationPreview(changedFiles, rootDir = ROOT) {
  const migrations = [];
  for (const entry of changedFiles ?? []) {
    const file = typeof entry === "string" ? entry : entry?.filename;
    const ok = file?.startsWith("apps/api/drizzle/") && file.endsWith(".sql");
    if (!ok || entry?.status === "removed" || !existsSync(join(rootDir, file)))
      continue;
    const sql = stripSqlComments(readFileSync(join(rootDir, file), "utf8"));
    const ddlCount = sql.split(";").filter((s) => DDL_RE.test(s.trim())).length;
    const destructive = DESTRUCTIVE.flatMap(([k, r]) =>
      r.test(sql) ? [k] : [],
    );
    migrations.push({
      file,
      schema: file.includes("/drizzle/quills/") ? "quills" : "kaneo",
      ddlCount,
      destructive,
    });
  }
  const hasDestructive = migrations.some((m) => m.destructive.length > 0);
  const totalDdl = migrations.reduce((sum, m) => sum + m.ddlCount, 0);
  return { migrations, hasDestructive, totalDdl };
}

export function deriveTouchedDomains(files) {
  const toDom = (raw) => {
    const f = String(raw).replace(/\\/g, "/");
    if (/^apps\/api\/(?:src|drizzle)\/quills\//.test(f)) return "quills-api";
    if (/^(?:apps|packages)\/[^/]+\//.test(f)) return f.split("/")[1];
    if (/^(?:\.github|scripts)\//.test(f)) return "ci-infra";
    if (/^(?:charts\/|Dockerfile)/.test(f)) return "deploy";
    return f.includes("/") ? f.split("/")[0] : null;
  };
  return [...new Set((files ?? []).map(toDom).filter(Boolean))].sort();
}

export function collectImpactSummary(
  rootDir = ROOT,
  baseRef = null,
  changedFiles = undefined,
) {
  let report = { tier: 3, reason: "impact-unavailable" };
  try {
    report = analyzeChangeImpact({ rootDir, baseRef, changedFiles });
  } catch {
    // Fallback to tier 3 when verification registries are unavailable.
  }
  return {
    tier: report.tier,
    reason: report.reason,
    impactedGoldenPaths: report.impactedGoldenPaths ?? [],
    impactedInvariants: report.impactedInvariants ?? [],
    impactedSpecs: report.impactedSpecs ?? [],
    touchedDomains: deriveTouchedDomains(
      changedFiles ?? report.directFiles ?? [],
    ),
  };
}

export function collectBundleAndLatencySummary(
  rootDir = ROOT,
  changedFiles = [],
) {
  const get = (rel) => readJson(join(rootDir, rel));
  const b = get("scripts/guardrails/budgets.json");
  const has = (re) => (changedFiles ?? []).some((f) => re.test(f));
  return {
    budgets: {
      web: b?.bundle?.web ?? null,
      widget: b?.bundle?.widget ?? null,
      apiLatency: b?.apiLatency ?? null,
    },
    touched: {
      webBundle: has(/^(?:apps\/web|packages\/(?:libs|permissions))\//),
      widgetBundle: has(/^packages\/widget\//),
      apiHotPath: has(/^apps\/api\/(?:src|drizzle)\//),
    },
    reports: {
      bundle:
        get(".cache/bundle-report.json") ??
        get(".cache/guardrails/bundle-budgets.json"),
      latency:
        get(".cache/latency-report.json") ??
        get(".cache/guardrails/latency-report.json"),
    },
  };
}

export function evaluateVideoEvidenceStatus(prBody, context = {}) {
  const r = validatePrBody(prBody ?? "", context);
  const m = r.manifest;
  const stale = r.errors.some((e) => e.includes("Stale evidence"));
  let status = "missing";
  if (r.valid) status = "pass";
  else if (m) status = stale ? "stale" : "incomplete";
  return {
    status,
    valid: r.valid,
    mode: m?.mode ?? null,
    videoUrl: m?.video?.url ?? null,
    commitSha: m?.commitSha ?? null,
    errors: r.errors,
    warnings: r.warnings,
  };
}

function renderMigrations(p) {
  if (!p?.migrations?.length)
    return "### SQL Migrations Preview\n\nNo new SQL migrations detected.";
  const warn = p.hasDestructive
    ? "> [!WARNING]\n> Destructive SQL detected (`DROP TABLE`, `DROP COLUMN`, or `TRUNCATE`). Review rollback safety.\n\n"
    : "";
  const row = (m) => {
    const fl = m.destructive.length ? `⚠️ ${m.destructive.join(", ")}` : "None";
    return `| \`${esc(m.file)}\` | \`${m.schema}\` | ${m.ddlCount} | ${fl} |`;
  };
  return `### SQL Migrations Preview\n\n${warn}| Migration | Schema | DDL | Destructive Flags |\n| --- | --- | ---: | --- |\n${p.migrations.map(row).join("\n")}`;
}

function renderBudgets(s) {
  const { web, widget, apiLatency: api } = s?.budgets ?? {};
  const { touched: t = {}, reports: r = {} } = s ?? {};
  const vals = Object.values(api?.endpoints ?? {}).map((e) => e.p95FailMs);
  const p95 = vals.length
    ? `${Math.min(...vals)}–${Math.max(...vals)} ms`
    : "n/a";
  const burst = api?.burst ? ` (burst <= ${api.burst.p95FailMs} ms)` : "";
  const fmt = (v) => (v ? kb(v) : "—");
  const fl = (v) => (v ? "Touched" : "Untouched");
  const lim = (v) => (v ? `<= ${kb(v)}` : "n/a");
  const lV = r.latency?.p95Ms != null ? `${r.latency.p95Ms} ms` : "—";
  return `### Bundle & Latency Budgets\n\n| Surface | Active Budget | Measured | PR Touch |\n| --- | --- | --- | --- |\n| Web Entry JS (gzip) | ${lim(web?.maxEntryJsGzipBytes)} | ${fmt(r.bundle?.web?.entryJsGzipBytes)} | ${fl(t.webBundle)} |\n| Widget \`browser.js\` (gzip) | ${lim(widget?.maxBrowserJsGzipBytes)} | ${fmt(r.bundle?.widget?.browserJsGzipBytes)} | ${fl(t.widgetBundle)} |\n| API Endpoint p95 Latency | ${p95}${burst} | ${lV} | ${fl(t.apiHotPath)} |`;
}

function renderVideo(v) {
  const ex = v?.mode ? [`mode: \`${esc(v.mode)}\``] : [];
  const url = typeof v?.videoUrl === "string" ? v.videoUrl.trim() : "";
  if (/^https:\/\/[^\s()<>]+$/.test(url)) ex.push(`[Watch video](${url})`);
  const sfx = ex.length ? ` (${ex.join(" · ")})` : "";
  const hint =
    !v?.valid && v?.errors?.length
      ? `\n- **Next step:** ${esc(v.errors[0])}`
      : "";
  return `### PR Video Evidence\n\n- **Status:** ${BADGES[v?.status] ?? BADGES.missing}${sfx}${hint}`;
}

export function renderDashboardMarkdown(data) {
  const { branch, headSha, wwwTouched, impact: imp } = data;
  const ts = data.timestamp ?? new Date().toISOString();
  const url = wwwTouched ? buildPagesPreviewUrl(branch) : null;
  const gps = imp?.impactedGoldenPaths ?? [];
  const gpList = gps
    .slice(0, 8)
    .map((id) => `\`${esc(id)}\``)
    .join(", ");
  const gpText = gps.length
    ? `${gps.length} (${gpList}${gps.length > 8 ? `, +${gps.length - 8} more` : ""})`
    : "None";
  const domains = imp?.touchedDomains?.length
    ? imp.touchedDomains.map((d) => `\`${esc(d)}\``).join(", ")
    : "None";
  const preview = url
    ? `> **Cloudflare Pages Preview (\`apps/www\`):** [${url}](${url})\n\n`
    : "";
  const tier = `**Tier ${imp?.tier ?? 3}** (\`${esc(imp?.reason ?? "unknown")}\`)`;
  const counts = `${imp?.impactedInvariants?.length ?? 0} / ${imp?.impactedSpecs?.length ?? 0}`;
  return `${DASHBOARD_MARKER}\n## Albus PR Engineering Dashboard\n\n${preview}### Impacted Golden Paths\n\n| Verification Tier | Touched Domains | Golden Paths | Invariants / Specs |\n| --- | --- | --- | --- |\n| ${tier} | ${domains} | ${gpText} | ${counts} |\n\n${renderMigrations(data.migrations)}\n\n${renderBudgets(data.budgets)}\n\n${renderVideo(data.video)}\n\n<sub>Updated for commit \`${esc(headSha ?? "unknown")}\` at \`${esc(ts)}\`</sub>\n`;
}

function gitDiff(base, head, extra = []) {
  if (!base || !head) return [];
  try {
    const out = execFileSync(
      "git",
      ["diff", "--name-only", ...extra, `${base}...${head}`],
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
    return out ? out.split("\n") : [];
  } catch {
    return [];
  }
}

export function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--") || argv[i + 1] === undefined) continue;
    const key = argv[i]
      .slice(2)
      .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    opts[key] = argv[++i];
  }
  return opts;
}

function runCli() {
  const o = parseCliArgs(process.argv.slice(2));
  const pr = readJson(process.env.GITHUB_EVENT_PATH)?.pull_request;
  const repo = o.repo ?? process.env.GITHUB_REPOSITORY;
  const prNum = Number(o.pr ?? pr?.number);
  const base = o.base ?? pr?.base?.sha;
  const head = o.head ?? pr?.head?.sha ?? "HEAD";
  const branch = o.branch ?? pr?.head?.ref ?? "";
  const changed = gitDiff(base, head);
  const added = gitDiff(base, head, ["--diff-filter=A"]);
  const body = o.prBodyFile
    ? readFileSync(o.prBodyFile, "utf8")
    : (pr?.body ?? "");
  const pullRequest = Number.isInteger(prNum) && prNum > 0 ? prNum : undefined;
  const md = renderDashboardMarkdown({
    branch,
    headSha: head,
    wwwTouched: changed.some((f) => f.startsWith("apps/www/")),
    impact: collectImpactSummary(ROOT, base, changed),
    migrations: collectMigrationPreview(added, ROOT),
    budgets: collectBundleAndLatencySummary(ROOT, changed),
    video: evaluateVideoEvidenceStatus(body, {
      repository: repo,
      branch,
      headSha: head,
      pullRequest,
      changedFiles: changed,
    }),
  });
  if (!o.output) {
    process.stdout.write(md);
    return;
  }
  mkdirSync(dirname(resolve(o.output)), { recursive: true });
  writeFileSync(o.output, md, "utf8");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  runCli();
