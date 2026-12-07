import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkUnregisteredRoutes,
  extractMountedRoutes,
} from "./registry-routes.mjs";

export { extractMountedRoutes };
const REQUIRED_GP_TESTS = ["unit", "integration", "contract", "e2e"];

function addV(violations, registry, id, rule, details) {
  violations.push({ registry, id, rule, ...details });
}

function readRegistryJson(rootDir, relPath, violations) {
  const fullPath = join(rootDir, relPath);
  if (!existsSync(fullPath)) {
    addV(violations, relPath, relPath, "missing-registry", {
      message: `Registry file "${relPath}" does not exist.`,
      remediation: `Restore "${relPath}" with valid schema entries.`,
    });
    return null;
  }
  try {
    return JSON.parse(readFileSync(fullPath, "utf8"));
  } catch (error) {
    addV(violations, relPath, relPath, "invalid-json", {
      message: `Registry "${relPath}" failed to parse: ${error instanceof Error ? error.message : String(error)}`,
      remediation: `Fix JSON syntax errors in "${relPath}".`,
    });
    return null;
  }
}

function listAdrPrefixes(rootDir) {
  const adrDir = join(rootDir, "docs/adr");
  if (!existsSync(adrDir)) return new Set();
  const ids = new Set();
  for (const name of readdirSync(adrDir)) {
    const match = /^(ADR-\d+)(?:-.*)?\.md$/.exec(name);
    if (match) ids.add(match[1]);
  }
  return ids;
}

function checkFiles(ctx, registry, id, files) {
  for (const relPath of files ?? []) {
    if (
      typeof relPath === "string" &&
      relPath.trim() &&
      !existsSync(join(ctx.rootDir, relPath))
    ) {
      addV(ctx.violations, registry, id, "missing-file", {
        message: `Referenced file "${relPath}" does not exist on disk.`,
        remediation: `Update "${registry}" entry "${id}" or restore "${relPath}".`,
      });
    }
  }
}

function checkAdrs(ctx, registry, id, adrs) {
  for (const adrId of adrs ?? []) {
    if (!ctx.adrIds.has(adrId)) {
      addV(ctx.violations, registry, id, "missing-adr", {
        message: `Referenced ADR "${adrId}" has no matching docs/adr/${adrId}*.md file.`,
        remediation: `Create docs/adr/${adrId}-<title>.md or fix the ADR ID in "${registry}".`,
      });
    }
  }
}

function checkRequired(ctx, registry, item, fields) {
  const id = item?.id ?? "<missing-id>";
  for (const field of fields) {
    const val = item?.[field];
    const empty =
      val == null ||
      (typeof val === "string" && !val.trim()) ||
      (Array.isArray(val) && val.length === 0);
    if (empty) {
      addV(ctx.violations, registry, id, "required-field", {
        message: `Required field "${field}" is missing or empty.`,
        remediation: `Populate "${field}" for "${id}" in "${registry}".`,
      });
    }
  }
}

function registerId(ctx, registry, id) {
  if (!id || typeof id !== "string") return;
  if (ctx.allIds.has(id)) {
    addV(ctx.violations, registry, id, "duplicate-id", {
      message: `Duplicate registry ID "${id}".`,
      remediation:
        "Ensure every ID is unique across all verification registries.",
    });
    return;
  }
  ctx.allIds.add(id);
}

function checkRefs(ctx, target, refs, validSet) {
  for (const ref of refs ?? []) {
    if (!validSet.has(ref)) {
      addV(
        ctx.violations,
        target.registry,
        target.id,
        `unknown-${target.kind}-ref`,
        {
          message: `Entry "${target.id}" references unknown ${target.kind} "${ref}".`,
          remediation: `Use a registered ${target.kind} ID in "${target.registry}".`,
        },
      );
    }
  }
}

function validateGoldenPaths(ctx, goldenPaths, invIds) {
  const reg = "verification/golden-paths.json";
  const canonicalOwners = new Map();
  const required = [
    "id",
    "name",
    "description",
    "criticality",
    "ownerModule",
    "canonicalImplementation",
    "protectedFiles",
    "invariants",
    "specifications",
    "adrs",
    "requiredCiChecks",
  ];
  for (const gp of goldenPaths) {
    registerId(ctx, reg, gp.id);
    checkRequired(ctx, reg, gp, required);
    checkRefs(
      ctx,
      { registry: reg, id: gp.id, kind: "invariant" },
      gp.invariants,
      invIds,
    );
    const canon = gp.canonicalImplementation;
    if (canon && canonicalOwners.has(canon)) {
      ctx.violations.push({
        registry: reg,
        id: gp.id,
        rule: "duplicate-canonical-implementation",
        message: `canonicalImplementation "${canon}" is already owned by "${canonicalOwners.get(canon)}".`,
        remediation:
          "Assign each golden path a distinct canonicalImplementation.",
      });
    } else if (canon) {
      canonicalOwners.set(canon, gp.id);
    }
    for (const kind of REQUIRED_GP_TESTS) {
      if (!Array.isArray(gp.tests?.[kind]) || gp.tests[kind].length === 0) {
        ctx.violations.push({
          registry: reg,
          id: gp.id,
          rule: "missing-test-tier",
          message: `Golden path "${gp.id}" must declare at least one "${kind}" test.`,
          remediation: `Add a "${kind}" test path to "${gp.id}" in "${reg}".`,
        });
      }
    }
    checkFiles(ctx, reg, gp.id, [
      canon,
      ...(gp.protectedFiles ?? []),
      ...(gp.transitiveDependencies ?? []),
      ...(gp.specifications ?? []),
      ...Object.values(gp.tests ?? {}).flat(),
    ]);
    checkAdrs(ctx, reg, gp.id, gp.adrs);
  }
}

function validateInvariants(ctx, invariants, gpIds) {
  const reg = "verification/invariants.json";
  const required = [
    "id",
    "title",
    "description",
    "severity",
    "goldenPaths",
    "positiveTests",
    "negativeTests",
  ];
  for (const inv of invariants) {
    registerId(ctx, reg, inv.id);
    checkRequired(ctx, reg, inv, required);
    checkRefs(
      ctx,
      { registry: reg, id: inv.id, kind: "golden-path" },
      inv.goldenPaths,
      gpIds,
    );
    checkFiles(ctx, reg, inv.id, [
      ...(inv.positiveTests ?? []),
      ...(inv.negativeTests ?? []),
      ...(inv.specifications ?? []),
    ]);
    checkAdrs(ctx, reg, inv.id, inv.adrs);
  }
}

function validateSpecs(ctx, specs, sets) {
  const reg = "verification/spec-map.json";
  for (const spec of specs) {
    registerId(ctx, reg, spec.id);
    checkRequired(ctx, reg, spec, [
      "id",
      "tlaFile",
      "cfgFile",
      "executableModel",
      "goldenPaths",
      "invariants",
      "conformanceTests",
    ]);
    checkRefs(
      ctx,
      { registry: reg, id: spec.id, kind: "golden-path" },
      spec.goldenPaths,
      sets.gpIds,
    );
    checkRefs(
      ctx,
      { registry: reg, id: spec.id, kind: "invariant" },
      spec.invariants,
      sets.invIds,
    );
    checkFiles(ctx, reg, spec.id, [
      spec.tlaFile,
      spec.cfgFile,
      spec.executableModel,
      ...(spec.protectedImplementationFiles ?? []),
      ...(spec.conformanceTests ?? []),
    ]);
  }
}

function validateIncidents(ctx, incidents, sets) {
  const reg = "verification/incidents.json";
  for (const inc of incidents) {
    registerId(ctx, reg, inc.id);
    checkRequired(ctx, reg, inc, [
      "id",
      "title",
      "rootCause",
      "fixFiles",
      "regressionTests",
      "goldenPaths",
      "invariants",
    ]);
    checkRefs(
      ctx,
      { registry: reg, id: inc.id, kind: "golden-path" },
      inc.goldenPaths,
      sets.gpIds,
    );
    checkRefs(
      ctx,
      { registry: reg, id: inc.id, kind: "invariant" },
      inc.invariants,
      sets.invIds,
    );
    checkFiles(ctx, reg, inc.id, [
      ...(inc.fixFiles ?? []),
      ...(inc.regressionTests ?? []),
    ]);
  }
}

function validateMutationTargets(ctx, targets, gpIds) {
  const reg = "verification/mutation-config.json";
  for (const target of targets) {
    registerId(ctx, reg, target.id);
    checkRequired(ctx, reg, target, [
      "id",
      "file",
      "goldenPath",
      "testCommand",
    ]);
    if (typeof target.minScore !== "number" || target.minScore <= 0) {
      ctx.violations.push({
        registry: reg,
        id: target.id ?? "<missing-id>",
        rule: "invalid-min-score",
        message: `Mutation target "${target.id}" must declare a positive numeric minScore.`,
        remediation: `Set a positive minScore for "${target.id}" in "${reg}".`,
      });
    }
    const gpRef = target.goldenPath ? [target.goldenPath] : [];
    checkRefs(
      ctx,
      { registry: reg, id: target.id, kind: "golden-path" },
      gpRef,
      gpIds,
    );
    checkFiles(ctx, reg, target.id, [target.file]);
  }
}

export function validateRegistries(options = {}) {
  const rootDir = resolve(
    options.rootDir ?? join(dirname(fileURLToPath(import.meta.url)), "../.."),
  );
  const violations = [];
  const ctx = {
    rootDir,
    violations,
    allIds: new Set(),
    adrIds: listAdrPrefixes(rootDir),
  };
  const goldenPaths =
    readRegistryJson(rootDir, "verification/golden-paths.json", violations)
      ?.goldenPaths ?? [];
  const invariants =
    readRegistryJson(rootDir, "verification/invariants.json", violations)
      ?.invariants ?? [];
  const specs =
    readRegistryJson(rootDir, "verification/spec-map.json", violations)
      ?.mappings ?? [];
  const incidents =
    readRegistryJson(rootDir, "verification/incidents.json", violations)
      ?.incidents ?? [];
  const targets =
    readRegistryJson(rootDir, "verification/mutation-config.json", violations)
      ?.targets ?? [];

  const gpIds = new Set(goldenPaths.map((gp) => gp.id).filter(Boolean));
  const invIds = new Set(invariants.map((inv) => inv.id).filter(Boolean));
  validateGoldenPaths(ctx, goldenPaths, invIds);
  validateInvariants(ctx, invariants, gpIds);
  validateSpecs(ctx, specs, { gpIds, invIds });
  validateIncidents(ctx, incidents, { gpIds, invIds });
  validateMutationTargets(ctx, targets, gpIds);
  const routeStats = checkUnregisteredRoutes(ctx, goldenPaths);
  return {
    ok: violations.length === 0,
    timestamp: new Date().toISOString(),
    violations,
    stats: {
      goldenPaths: goldenPaths.length,
      invariants: invariants.length,
      specs: specs.length,
      incidents: incidents.length,
      mutationTargets: targets.length,
      mountedRoutes: routeStats.mountedCount,
      registeredPrefixes: routeStats.registeredPrefixes,
    },
  };
}

function runCli() {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf("--root");
  const rootDir =
    rootIdx >= 0 && args[rootIdx + 1]
      ? resolve(args[rootIdx + 1])
      : resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const result = validateRegistries({ rootDir });
  const cacheDir = join(rootDir, ".cache/verification");
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(
    join(cacheDir, "registry-report.json"),
    `${JSON.stringify(result, null, 2)}\n`,
    "utf8",
  );
  if (args.includes("--json"))
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else if (result.ok) {
    process.stdout.write(
      `Verification registries valid: ${result.stats.goldenPaths} golden paths, ${result.stats.invariants} invariants, ${result.stats.specs} specs, ${result.stats.incidents} incidents, ${result.stats.mountedRoutes} mounted routes covered.\n`,
    );
  } else {
    for (const v of result.violations) {
      process.stderr.write(
        `[${v.rule}] ${v.registry} (${v.id}): ${v.message}\n  Remediation: ${v.remediation}\n`,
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
