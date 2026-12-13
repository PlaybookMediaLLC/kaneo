import { parse } from "@babel/parser";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkCanonicalOutboundEcho,
  checkDnsLookupDualStack,
  checkEnvFallbackSecretExpr,
  checkEscapedLikePattern,
  checkQuillsCreateRouteBoundary,
  checkStandaloneRedisInstantiation,
} from "./architecture-extra-rules.mjs";
import {
  checkBillingStatusSet,
  checkCustomFieldDuplication,
  checkFallbackSecret,
  checkInstanceAdminRole,
  checkLayerBoundaryImport,
  checkQuillsSystemImport,
  finalizeFileRules,
  normalizeRel,
  trackHmacUsage,
  trackProjectMoveDelete,
} from "./architecture-rules.mjs";

const PARSE_PLUGINS = [
  "typescript",
  "jsx",
  "decorators-legacy",
  "importAttributes",
];
const SCAN_ROOTS = [
  "apps/api/src",
  "apps/web/src",
  "apps/mobile/src",
  "apps/site",
  "apps/www",
  "packages",
  "plugins",
];
const SCANNABLE_EXTS = new Set([".ts", ".tsx", ".js", ".mjs"]);
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".cache",
  ".next",
  ".turbo",
  "generated",
  "vendor",
  "drizzle",
]);
const IGNORED_FILES = new Set(["routeTree.gen.ts"]);
const QUILLS_ALLOWED_INFRA = [
  "/jobs/",
  "/framework/",
  "/test/",
  "/transfer/",
  "/privacy/",
  "database/quills/",
  "/engine/",
  "automation/engine.ts",
  "integrations/crm-notes.ts",
];

function isTestOrFixture(relPath) {
  return /\.(test|spec|fixture)\.[cm]?[jt]sx?$|\b__tests__\b/.test(relPath);
}

function isQuillsAllowedInfra(relPath) {
  return (
    QUILLS_ALLOWED_INFRA.some((part) => relPath.includes(part)) ||
    relPath.endsWith("-job.ts") ||
    relPath.endsWith("/job.ts")
  );
}

function pushAstChildren(node, stack) {
  for (const [key, value] of Object.entries(node)) {
    if (key === "loc" || key === "start" || key === "end" || key === "comments")
      continue;
    if (Array.isArray(value)) {
      for (const item of value)
        if (item && typeof item.type === "string") stack.push(item);
    } else if (value && typeof value.type === "string") stack.push(value);
  }
}

function createScanContext(relPath, source) {
  const normalized = normalizeRel(relPath);
  const isTest = isTestOrFixture(normalized);
  const adminExcluded =
    isTest ||
    normalized.endsWith("/instance-admin-role.ts") ||
    normalized.endsWith("/auth-openapi.ts") ||
    normalized === "apps/api/src/quills/transfer/import-archive.ts";
  return {
    relPath: normalized,
    isTest,
    mentionsAuthSecret: /\b(?:AUTH_SECRET|BETTER_AUTH_SECRET)\b/.test(source),
    checkAdminRole: normalized.startsWith("apps/api/src/") && !adminExcluded,
    isQuillsRoute:
      normalized.startsWith("apps/api/src/quills/") &&
      !isTest &&
      !isQuillsAllowedInfra(normalized),
    isVerifySigFile: !isTest && /verify-signature[^/]*\.ts$/.test(normalized),
    isMoveProjectFile:
      normalized === "apps/api/src/project/controllers/move-project.ts",
    hexBufferLines: [],
    hasStrictHexRegex: false,
    hasTaskShareDelete: false,
    violations: [],
  };
}

export function scanArchitectureSource(relPath, source) {
  const ctx = createScanContext(relPath, source);
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      allowReturnOutsideFunction: true,
      plugins: PARSE_PLUGINS,
      errorRecovery: true,
    });
  } catch {
    // Parse failures are reported by typecheck/guardrails.
    return ctx.violations;
  }
  const stack = [ast.program];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node.type !== "string") continue;
    const line = node.loc?.start.line ?? 1;
    checkLayerBoundaryImport(node, ctx, line);
    checkFallbackSecret(node, ctx, line);
    checkEnvFallbackSecretExpr(node, ctx, line);
    checkInstanceAdminRole(node, ctx, line);
    checkBillingStatusSet(node, ctx, line);
    checkCustomFieldDuplication(node, ctx, line);
    checkCanonicalOutboundEcho(node, ctx, line);
    checkEscapedLikePattern(node, ctx, line);
    checkQuillsCreateRouteBoundary(node, ctx, line);
    checkQuillsSystemImport(node, ctx, line);
    checkDnsLookupDualStack(node, ctx, line);
    checkStandaloneRedisInstantiation(node, ctx, line);
    trackHmacUsage(node, ctx, line);
    trackProjectMoveDelete(node, ctx);
    pushAstChildren(node, stack);
  }
  finalizeFileRules(ctx);
  return ctx.violations;
}

function collectFiles(rootDir, relDir, out) {
  const absDir = join(rootDir, relDir);
  if (!existsSync(absDir)) return;
  for (const name of readdirSync(absDir).sort()) {
    if (IGNORED_DIRS.has(name) || IGNORED_FILES.has(name)) continue;
    const relPath = `${relDir}/${name}`;
    const stats = statSync(join(rootDir, relPath));
    if (stats.isDirectory()) collectFiles(rootDir, relPath, out);
    else if (
      stats.isFile() &&
      [...SCANNABLE_EXTS].some((ext) => name.endsWith(ext))
    )
      out.push(relPath);
  }
}

export function checkArchitecture(options = {}) {
  const rootDir = resolve(
    options.rootDir ?? join(dirname(fileURLToPath(import.meta.url)), "../.."),
  );
  const files = options.files ? options.files.map(normalizeRel) : [];
  if (!options.files) {
    for (const root of SCAN_ROOTS) collectFiles(rootDir, root, files);
    files.sort();
  }
  const violations = [];
  for (const relPath of files) {
    const fullPath = join(rootDir, relPath);
    if (existsSync(fullPath))
      violations.push(
        ...scanArchitectureSource(relPath, readFileSync(fullPath, "utf8")),
      );
  }
  return {
    ok: violations.length === 0,
    timestamp: new Date().toISOString(),
    violations,
    scannedFiles: files.length,
  };
}

function runCli() {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf("--root");
  const filesIdx = args.indexOf("--files");
  const rootDir =
    rootIdx >= 0 && args[rootIdx + 1]
      ? resolve(args[rootIdx + 1])
      : resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const files =
    filesIdx >= 0 && args[filesIdx + 1]
      ? args[filesIdx + 1].split(",").filter(Boolean)
      : undefined;
  const result = checkArchitecture({ rootDir, files });
  const cacheDir = join(rootDir, ".cache/verification");
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "architecture-report.json"),
    `${JSON.stringify(result, null, 2)}\n`,
    "utf8",
  );
  if (args.includes("--json"))
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else if (result.ok)
    process.stdout.write(
      `Architecture check passed across ${result.scannedFiles} files (0 violations).\n`,
    );
  else {
    for (const v of result.violations) {
      process.stderr.write(
        `[${v.adr}/${v.rule}] ${v.file}:${v.line} — ${v.reason}\n  Remediation: ${v.remediation}\n`,
      );
    }
  }
  if (!result.ok) process.exitCode = 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  runCli();
