import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDependencyGraph,
  getTransitiveDependents,
  normalizeRelPath,
} from "./dependency-graph.mjs";

const TIER3_EXACT = new Set([
  "pnpm-lock.yaml",
  "package.json",
  "pnpm-workspace.yaml",
  "tsconfig.json",
  "AGENTS.md",
  "CLAUDE.md",
  "apps/api/AGENTS.md",
  "apps/mobile/AGENTS.md",
  "apps/api/src/database/schema.ts",
  "apps/api/src/database/index.ts",
  "apps/api/src/index.ts",
  "apps/api/src/authenticated-routes.ts",
  "apps/api/src/public-routes.ts",
  "apps/docs/openapi.json",
  ".github/CODEOWNERS",
]);
const TIER3_PREFIXES = [
  ".github/workflows/",
  ".agents/skills/",
  "scripts/verification/",
  "scripts/guardrails/",
  "scripts/ci/",
  "verification/",
  "docs/adr/",
  "apps/api/drizzle/",
  "charts/",
];
const TIER3_CONFIG_RE =
  /^(?:Dockerfile|docker-compose|vite\.config|vitest\.config|oxlint)/;

function emptyTests() {
  return { unit: [], property: [], integration: [], contract: [], e2e: [] };
}

function loadRegistries(rootDir) {
  const read = (rel) => JSON.parse(readFileSync(join(rootDir, rel), "utf8"));
  return {
    goldenPaths: read("verification/golden-paths.json").goldenPaths ?? [],
    invariants: read("verification/invariants.json").invariants ?? [],
    specs: read("verification/spec-map.json").mappings ?? [],
  };
}

export function isRuntimeNeutralDoc(relPath) {
  const normalized = normalizeRelPath(relPath);
  if (normalized === "README.md") return true;
  if (normalized.startsWith("docs/") && !normalized.startsWith("docs/adr/")) {
    return true;
  }
  return (
    normalized.startsWith("apps/docs/") &&
    normalized !== "apps/docs/openapi.json" &&
    !normalized.endsWith("/openapi.json")
  );
}

export function isTier3SharedInfra(relPath) {
  const normalized = normalizeRelPath(relPath);
  if (TIER3_EXACT.has(normalized)) return true;
  if (TIER3_PREFIXES.some((prefix) => normalized.startsWith(prefix)))
    return true;
  return TIER3_CONFIG_RE.test(normalized);
}

function resolveGitBase(rootDir, explicitBase) {
  if (explicitBase) return explicitBase;
  const ghBase = process.env.GITHUB_BASE_REF;
  const candidates = [
    process.env.VERIFICATION_BASE_REF,
    process.env.GUARDRAILS_BASE_REF,
    ghBase ? `origin/${ghBase}` : null,
    ghBase,
    "origin/main",
    "main",
    "HEAD~1",
  ].filter(Boolean);
  for (const ref of candidates) {
    try {
      execFileSync("git", ["rev-parse", "--verify", "--quiet", ref], {
        cwd: rootDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return ref;
    } catch {
      // Candidate ref unavailable; try the next one.
    }
  }
  return null;
}

function gitFileLines(rootDir, args) {
  try {
    return execFileSync("git", args, {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    return null;
  }
}

function resolveChangedFilesFromGit(rootDir, baseRef) {
  const base = resolveGitBase(rootDir, baseRef);
  if (!base) return null;
  const committed = gitFileLines(rootDir, [
    "diff",
    "--name-only",
    `${base}...HEAD`,
  ]);
  if (committed === null) return null;
  const working = gitFileLines(rootDir, ["diff", "--name-only"]) ?? [];
  const staged =
    gitFileLines(rootDir, ["diff", "--cached", "--name-only"]) ?? [];
  const untracked =
    gitFileLines(rootDir, ["ls-files", "--others", "--exclude-standard"]) ?? [];
  return [...new Set([...committed, ...working, ...staged, ...untracked])];
}

function matchesOwnerModule(ownerModule, impactedSet) {
  if (!ownerModule) return false;
  const prefix = `${ownerModule}/`;
  for (const file of impactedSet) {
    if (file === ownerModule || file.startsWith(prefix)) return true;
  }
  return false;
}

function goldenPathMatchesSet(gp, impactedSet) {
  const listed = [
    gp.canonicalImplementation,
    ...(gp.protectedFiles ?? []),
    ...(gp.transitiveDependencies ?? []),
  ].filter(Boolean);
  if (listed.some((file) => impactedSet.has(file))) return true;
  return matchesOwnerModule(gp.ownerModule, impactedSet);
}

function specMatchesSet(spec, impactedSet) {
  const files = [
    spec.tlaFile,
    spec.cfgFile,
    spec.executableModel,
    ...(spec.protectedImplementationFiles ?? []),
  ].filter(Boolean);
  return files.some((file) => impactedSet.has(file));
}

function collectTestBuckets(goldenPaths, specs) {
  const buckets = {
    unit: new Set(),
    property: new Set(),
    integration: new Set(),
    contract: new Set(),
    e2e: new Set(),
  };
  for (const gp of goldenPaths) {
    for (const key of Object.keys(buckets)) {
      for (const testPath of gp.tests?.[key] ?? []) buckets[key].add(testPath);
    }
  }
  for (const spec of specs) {
    for (const testPath of spec.conformanceTests ?? [])
      buckets.unit.add(testPath);
  }
  return {
    unit: [...buckets.unit].sort(),
    property: [...buckets.property].sort(),
    integration: [...buckets.integration].sort(),
    contract: [...buckets.contract].sort(),
    e2e: [...buckets.e2e].sort(),
  };
}

function buildSelectionPayload(selectedGps, selectedSpecs, registries) {
  const gpIds = new Set(selectedGps.map((gp) => gp.id));
  const invIds = new Set(selectedGps.flatMap((gp) => gp.invariants ?? []));
  const ciChecks = new Set(
    selectedGps.flatMap((gp) => gp.requiredCiChecks ?? []),
  );
  for (const inv of registries.invariants) {
    if ((inv.goldenPaths ?? []).some((id) => gpIds.has(id))) invIds.add(inv.id);
  }
  const specIds = new Set(selectedSpecs.map((spec) => spec.id));
  for (const spec of registries.specs) {
    if ((spec.goldenPaths ?? []).some((id) => gpIds.has(id)))
      specIds.add(spec.id);
  }
  const fullSpecs = registries.specs.filter((spec) => specIds.has(spec.id));
  return {
    impactedGoldenPaths: [...gpIds].sort(),
    impactedInvariants: [...invIds].sort(),
    impactedSpecs: [...specIds].sort(),
    impactedTests: collectTestBuckets(selectedGps, fullSpecs),
    requiredCiChecks: [...ciChecks].sort(),
  };
}

function buildTier3Result(registries, directFiles, reason) {
  return {
    tier: 3,
    skipExpensive: false,
    reason,
    directFiles,
    transitiveFiles: [],
    ...buildSelectionPayload(
      registries.goldenPaths,
      registries.specs,
      registries,
    ),
  };
}

function computeGraphImpact(rootDir, directFiles, registries, existingGraph) {
  const graph = existingGraph ?? buildDependencyGraph(rootDir);
  const transitiveFiles = [
    ...getTransitiveDependents(graph, directFiles),
  ].sort();
  const impactedSet = new Set([...directFiles, ...transitiveFiles]);

  const directSpecs = registries.specs.filter((spec) =>
    specMatchesSet(spec, impactedSet),
  );
  const specGpIds = new Set(directSpecs.flatMap((s) => s.goldenPaths ?? []));
  const impactedGps = registries.goldenPaths.filter(
    (gp) => goldenPathMatchesSet(gp, impactedSet) || specGpIds.has(gp.id),
  );

  if (impactedGps.length > 0) {
    return {
      tier: 2,
      skipExpensive: false,
      reason: "golden-path-impacted",
      directFiles,
      transitiveFiles,
      ...buildSelectionPayload(impactedGps, directSpecs, registries),
    };
  }
  return {
    tier: 1,
    skipExpensive: false,
    reason: "localized-non-golden-path",
    directFiles,
    transitiveFiles,
    impactedGoldenPaths: [],
    impactedInvariants: [],
    impactedSpecs: [],
    impactedTests: emptyTests(),
    requiredCiChecks: ["quality", "unit"],
  };
}

export function analyzeChangeImpact(options = {}) {
  const rootDir = resolve(
    options.rootDir ?? join(dirname(fileURLToPath(import.meta.url)), "../.."),
  );
  const registries = loadRegistries(rootDir);
  const rawFiles =
    options.changedFiles !== undefined
      ? options.changedFiles
      : resolveChangedFilesFromGit(rootDir, options.baseRef ?? null);
  const directFiles = Array.isArray(rawFiles)
    ? [...new Set(rawFiles.map(normalizeRelPath).filter(Boolean))].sort()
    : [];

  if (directFiles.length === 0) {
    return buildTier3Result(registries, [], "fail-closed-unknown-impact");
  }
  if (directFiles.every(isRuntimeNeutralDoc)) {
    return {
      tier: 0,
      skipExpensive: true,
      reason: "runtime-neutral-docs",
      directFiles,
      transitiveFiles: [],
      impactedGoldenPaths: [],
      impactedInvariants: [],
      impactedSpecs: [],
      impactedTests: emptyTests(),
      requiredCiChecks: [],
    };
  }
  if (directFiles.some(isTier3SharedInfra)) {
    return buildTier3Result(
      registries,
      directFiles,
      "shared-infrastructure-fail-closed",
    );
  }
  return computeGraphImpact(rootDir, directFiles, registries, options.graph);
}

function parseCliArgs(args) {
  const opts = { json: false, files: undefined, baseRef: null, rootDir: null };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--json") opts.json = true;
    else if (arg === "--files" && args[i + 1] !== undefined) {
      opts.files = args[++i].split(",").filter(Boolean);
    } else if (arg === "--base" && args[i + 1]) {
      opts.baseRef = args[++i];
    } else if (arg === "--root" && args[i + 1]) {
      opts.rootDir = resolve(args[++i]);
    }
  }
  return opts;
}

function runCli() {
  const opts = parseCliArgs(process.argv.slice(2));
  const rootDir =
    opts.rootDir ?? resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const report = {
    timestamp: new Date().toISOString(),
    ...analyzeChangeImpact({
      rootDir,
      changedFiles: opts.files,
      baseRef: opts.baseRef,
    }),
  };
  const cacheDir = join(rootDir, ".cache/verification");
  if (!existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "change-impact.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    `Change-impact tier ${report.tier} (${report.reason}): ${report.impactedGoldenPaths.length} golden paths, ${report.impactedInvariants.length} invariants, ${report.impactedSpecs.length} specs.\n`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runCli();
}
