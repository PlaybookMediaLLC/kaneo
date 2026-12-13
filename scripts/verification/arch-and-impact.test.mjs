import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import {
  checkArchitecture,
  scanArchitectureSource,
} from "./architecture-check.mjs";
import { analyzeChangeImpact } from "./change-impact.mjs";
import {
  buildDependencyGraph,
  getTransitiveDependents,
} from "./dependency-graph.mjs";
import { validateRegistries } from "./validate-registries.mjs";

function createTempRepo(files) {
  const dir = mkdtempSync(join(tmpdir(), "kaneo-verify-test-"));
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = join(dir, relPath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf8");
  }
  return dir;
}

function buildValidRegistryFixture() {
  const goldenPaths = {
    version: 1,
    goldenPaths: [
      {
        id: "GP-01-auth",
        name: "Auth",
        description: "Authentication flow",
        criticality: "critical",
        ownerModule: "apps/api/src/auth",
        routePrefixes: ["/auth", "/instance/status"],
        canonicalImplementation: "apps/api/src/auth/index.ts",
        protectedFiles: ["apps/api/src/auth/index.ts"],
        transitiveDependencies: ["packages/permissions/src/index.ts"],
        invariants: ["INV-01"],
        specifications: ["verification/formal/auth.tla"],
        tests: {
          unit: ["tests/unit/auth.test.ts"],
          property: ["tests/prop/auth.test.ts"],
          integration: ["tests/int/auth.test.ts"],
          contract: ["tests/contract/auth.test.ts"],
          e2e: ["tests/e2e/auth.test.mjs"],
        },
        adrs: ["ADR-001"],
        requiredCiChecks: ["quality", "unit", "golden-path-verification"],
      },
      {
        id: "GP-02-billing",
        name: "Billing",
        description: "Billing state",
        criticality: "critical",
        ownerModule: "apps/api/src/billing",
        routePrefixes: ["/billing"],
        canonicalImplementation: "apps/api/src/billing/state.ts",
        protectedFiles: ["apps/api/src/billing/state.ts"],
        transitiveDependencies: ["packages/permissions/src/index.ts"],
        invariants: ["INV-02"],
        specifications: ["verification/formal/billing.tla"],
        tests: {
          unit: ["tests/unit/billing.test.ts"],
          property: ["tests/prop/billing.test.ts"],
          integration: ["tests/int/billing.test.ts"],
          contract: ["tests/contract/billing.test.ts"],
          e2e: ["tests/e2e/billing.test.mjs"],
        },
        adrs: ["ADR-001"],
        requiredCiChecks: ["quality", "integration"],
      },
    ],
  };

  const invariants = {
    version: 1,
    invariants: [
      {
        id: "INV-01",
        title: "Auth required",
        description: "Protected endpoints require auth",
        severity: "critical",
        goldenPaths: ["GP-01-auth"],
        positiveTests: ["tests/unit/auth.test.ts"],
        negativeTests: ["tests/int/auth.test.ts"],
        specifications: ["verification/formal/auth.tla"],
        adrs: ["ADR-001"],
      },
      {
        id: "INV-02",
        title: "Billing monotonic",
        description: "No stale subscription overwrite",
        severity: "critical",
        goldenPaths: ["GP-02-billing"],
        positiveTests: ["tests/unit/billing.test.ts"],
        negativeTests: ["tests/int/billing.test.ts"],
        specifications: ["verification/formal/billing.tla"],
        adrs: ["ADR-001"],
      },
    ],
  };

  const specMap = {
    version: 1,
    mappings: [
      {
        id: "SPEC-01",
        tlaFile: "verification/formal/auth.tla",
        cfgFile: "verification/formal/auth.cfg",
        executableModel: "verification/formal/auth.model.mjs",
        goldenPaths: ["GP-01-auth"],
        invariants: ["INV-01"],
        protectedImplementationFiles: ["apps/api/src/auth/index.ts"],
        conformanceTests: ["tests/unit/auth.test.ts"],
      },
      {
        id: "SPEC-02",
        tlaFile: "verification/formal/billing.tla",
        cfgFile: "verification/formal/billing.cfg",
        executableModel: "verification/formal/billing.model.mjs",
        goldenPaths: ["GP-02-billing"],
        invariants: ["INV-02"],
        protectedImplementationFiles: ["apps/api/src/billing/state.ts"],
        conformanceTests: ["tests/unit/billing.test.ts"],
      },
    ],
  };

  const incidents = {
    version: 1,
    incidents: [
      {
        id: "INC-001",
        title: "Stale billing overwrite",
        rootCause: "Missing subscription id predicate",
        fixFiles: ["apps/api/src/billing/state.ts"],
        regressionTests: ["tests/unit/billing.test.ts"],
        goldenPaths: ["GP-02-billing"],
        invariants: ["INV-02"],
      },
    ],
  };

  const mutationConfig = {
    version: 1,
    minOverallScore: 80,
    targets: [
      {
        id: "mut-billing",
        file: "apps/api/src/billing/state.ts",
        goldenPath: "GP-02-billing",
        minScore: 85,
        testCommand: ["node", "--test"],
      },
    ],
  };

  return {
    "verification/golden-paths.json": JSON.stringify(goldenPaths, null, 2),
    "verification/invariants.json": JSON.stringify(invariants, null, 2),
    "verification/spec-map.json": JSON.stringify(specMap, null, 2),
    "verification/incidents.json": JSON.stringify(incidents, null, 2),
    "verification/mutation-config.json": JSON.stringify(
      mutationConfig,
      null,
      2,
    ),
    "docs/adr/ADR-001-canonical-source-of-truth.md": "# ADR-001\n",
    "packages/permissions/src/index.ts": "export const PERMS = ['read'];\n",
    "apps/api/src/auth/index.ts":
      'import { PERMS } from "@kaneo/permissions";\nexport const auth = () => PERMS;\n',
    "apps/api/src/billing/state.ts":
      'import { auth } from "../auth";\nexport const check = () => auth();\n',
    "apps/web/src/components/badge.tsx": "export const Badge = () => null;\n",
    "apps/api/src/authenticated-routes.ts":
      'export function reg(api: any) { api.route("/auth", {}); api.route("/billing", {}); }\n',
    "apps/api/src/public-routes.ts":
      'export function reg(api: any) { api.openapi({ path: "/instance/status" }); }\n',
    "verification/formal/auth.tla": "---- MODULE auth ----\n====\n",
    "verification/formal/auth.cfg": "SPECIFICATION Spec\n",
    "verification/formal/auth.model.mjs": "export default {};\n",
    "verification/formal/billing.tla": "---- MODULE billing ----\n====\n",
    "verification/formal/billing.cfg": "SPECIFICATION Spec\n",
    "verification/formal/billing.model.mjs": "export default {};\n",
    "tests/unit/auth.test.ts": "export {};\n",
    "tests/prop/auth.test.ts": "export {};\n",
    "tests/int/auth.test.ts": "export {};\n",
    "tests/contract/auth.test.ts": "export {};\n",
    "tests/e2e/auth.test.mjs": "export {};\n",
    "tests/unit/billing.test.ts": "export {};\n",
    "tests/prop/billing.test.ts": "export {};\n",
    "tests/int/billing.test.ts": "export {};\n",
    "tests/contract/billing.test.ts": "export {};\n",
    "tests/e2e/billing.test.mjs": "export {};\n",
  };
}

describe("dependency-graph", () => {
  it("resolves static, re-export, dynamic, workspace alias, and transitive dependents", () => {
    const dir = createTempRepo({
      "packages/permissions/src/index.ts": "export const ROLE = 'admin';\n",
      "apps/api/src/core/rbac.ts":
        'import { ROLE } from "@kaneo/permissions";\nexport const r = ROLE;\n',
      "apps/api/src/core/reexport.ts": 'export { r } from "./rbac";\n',
      "apps/api/src/feature/handler.ts":
        'export async function run() { return import("../core/reexport"); }\n',
      "apps/api/src/isolated.ts": "export const solo = 1;\n",
      "apps/web/src/lib/util.ts": "export const u = 1;\n",
      "apps/web/src/ui/button.tsx":
        'import { u } from "@/lib/util";\nexport const B = () => u;\n',
    });
    try {
      const graph = buildDependencyGraph(dir);
      assert.equal(graph.nodesCount, 7);
      assert.equal(graph.edgesCount, 4);

      const deps = getTransitiveDependents(graph, [
        "packages/permissions/src/index.ts",
      ]);
      assert.deepEqual([...deps].sort(), [
        "apps/api/src/core/rbac.ts",
        "apps/api/src/core/reexport.ts",
        "apps/api/src/feature/handler.ts",
      ]);

      const webDeps = getTransitiveDependents(graph, [
        "apps/web/src/lib/util.ts",
      ]);
      assert.deepEqual([...webDeps], ["apps/web/src/ui/button.tsx"]);

      const isolatedDeps = getTransitiveDependents(graph, [
        "apps/api/src/isolated.ts",
      ]);
      assert.equal(isolatedDeps.size, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("change-impact", () => {
  it("selects Tier 0 skipExpensive for runtime-neutral docs and Tier 3 for ADR/OpenAPI/unknown", () => {
    const dir = createTempRepo(buildValidRegistryFixture());
    try {
      const docsImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: [
          "README.md",
          "docs/guardrails.md",
          "apps/docs/guide.mdx",
        ],
      });
      assert.equal(docsImpact.tier, 0);
      assert.equal(docsImpact.skipExpensive, true);
      assert.equal(docsImpact.reason, "runtime-neutral-docs");
      assert.deepEqual(docsImpact.impactedGoldenPaths, []);

      const adrImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: ["docs/adr/ADR-001-canonical-source-of-truth.md"],
      });
      assert.equal(adrImpact.tier, 3);
      assert.equal(adrImpact.skipExpensive, false);
      assert.deepEqual(adrImpact.impactedGoldenPaths, [
        "GP-01-auth",
        "GP-02-billing",
      ]);

      const openApiImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: ["apps/docs/openapi.json"],
      });
      assert.equal(openApiImpact.tier, 3);
      assert.equal(openApiImpact.skipExpensive, false);

      const unknownImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: [],
      });
      assert.equal(unknownImpact.tier, 3);
      assert.equal(unknownImpact.skipExpensive, false);
      assert.equal(unknownImpact.reason, "fail-closed-unknown-impact");
      assert.deepEqual(unknownImpact.impactedGoldenPaths, [
        "GP-01-auth",
        "GP-02-billing",
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("selects all transitively affected golden paths for shared dependency edits and Tier 1 for isolated code", () => {
    const dir = createTempRepo(buildValidRegistryFixture());
    try {
      const sharedImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: ["packages/permissions/src/index.ts"],
      });
      assert.equal(sharedImpact.tier, 2);
      assert.equal(sharedImpact.skipExpensive, false);
      assert.deepEqual(sharedImpact.impactedGoldenPaths, [
        "GP-01-auth",
        "GP-02-billing",
      ]);
      assert.deepEqual(sharedImpact.impactedInvariants, ["INV-01", "INV-02"]);
      assert.deepEqual(sharedImpact.impactedSpecs, ["SPEC-01", "SPEC-02"]);
      assert.ok(
        sharedImpact.transitiveFiles.includes("apps/api/src/billing/state.ts"),
      );
      assert.ok(
        sharedImpact.requiredCiChecks.includes("golden-path-verification"),
      );

      const localizedImpact = analyzeChangeImpact({
        rootDir: dir,
        changedFiles: ["apps/web/src/components/badge.tsx"],
      });
      assert.equal(localizedImpact.tier, 1);
      assert.equal(localizedImpact.skipExpensive, false);
      assert.deepEqual(localizedImpact.impactedGoldenPaths, []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("validate-registries", () => {
  it("passes on a complete valid registry fixture", () => {
    const dir = createTempRepo(buildValidRegistryFixture());
    try {
      const res = validateRegistries({ rootDir: dir });
      assert.equal(res.ok, true, JSON.stringify(res.violations));
      assert.equal(res.stats.goldenPaths, 2);
      assert.equal(res.stats.mountedRoutes, 3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails on missing file, duplicate canonicalImplementation, and unregistered critical route", () => {
    const fixture = buildValidRegistryFixture();
    delete fixture["tests/e2e/billing.test.mjs"];
    const gpJson = JSON.parse(fixture["verification/golden-paths.json"]);
    gpJson.goldenPaths[1].canonicalImplementation =
      gpJson.goldenPaths[0].canonicalImplementation;
    fixture["verification/golden-paths.json"] = JSON.stringify(gpJson, null, 2);
    fixture["apps/api/src/authenticated-routes.ts"] =
      'export function reg(api: any) { api.route("/auth", {}); api.route("/billing", {}); api.route("/secret-admin", {}); }\n';

    const dir = createTempRepo(fixture);
    try {
      const res = validateRegistries({ rootDir: dir });
      assert.equal(res.ok, false);
      const rules = new Set(res.violations.map((v) => v.rule));
      assert.ok(rules.has("missing-file"), "expected missing-file violation");
      assert.ok(
        rules.has("duplicate-canonical-implementation"),
        "expected duplicate-canonical-implementation violation",
      );
      assert.ok(
        rules.has("unregistered-critical-route"),
        "expected unregistered-critical-route violation",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("architecture-check rules", () => {
  it("enforces ADR-002 no-web-imports-api-runtime (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/web/src/routes/board.tsx",
      'import { db } from "../../../api/src/database";\nexport const x = db;\n',
    );
    assert.ok(bad.some((v) => v.rule === "no-web-imports-api-runtime"));

    const good = scanArchitectureSource(
      "apps/web/src/routes/board.tsx",
      'import type { AppType } from "@kaneo/api";\nexport type T = AppType;\n',
    );
    assert.equal(good.length, 0);
  });

  it("enforces ADR-002 no-package-imports-app (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "packages/permissions/src/helper.ts",
      'import { auth } from "../../../apps/api/src/auth";\nexport const x = auth;\n',
    );
    assert.ok(bad.some((v) => v.rule === "no-package-imports-app"));

    const badLibsRuntime = scanArchitectureSource(
      "packages/libs/src/client.ts",
      'import { app } from "@kaneo/api";\nexport const c = app;\n',
    );
    assert.ok(badLibsRuntime.some((v) => v.rule === "no-package-imports-app"));

    const goodLibsType = scanArchitectureSource(
      "packages/libs/src/hono.ts",
      'import type { AppType } from "@kaneo/api";\nexport type A = AppType;\n',
    );
    assert.equal(goodLibsType.length, 0);
  });

  it("enforces ADR-001 no-hardcoded-fallback-secret (negative + positive)", () => {
    const bad1 = scanArchitectureSource(
      "apps/api/src/storage/local.ts",
      'export const k = process.env.AUTH_SECRET || "dev-local-storage-fallback-key";\n',
    );
    assert.ok(bad1.some((v) => v.rule === "no-hardcoded-fallback-secret"));

    const bad2 = scanArchitectureSource(
      "apps/api/src/admin/provider.ts",
      'export const k = process.env.BETTER_AUTH_SECRET ?? "kaneo-change-me";\n',
    );
    assert.ok(bad2.some((v) => v.rule === "no-hardcoded-fallback-secret"));

    const good = scanArchitectureSource(
      "apps/api/src/storage/local.ts",
      'import { resolveRuntimeSecret } from "../utils/auth-secret";\nexport const k = resolveRuntimeSecret("local");\n',
    );
    assert.equal(good.length, 0);
  });

  it("enforces ADR-001 canonical-instance-admin-check (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/api/src/utils/portal.ts",
      'export const isAdmin = (u: { role: string }) => u.role === "admin";\n',
    );
    assert.ok(bad.some((v) => v.rule === "canonical-instance-admin-check"));

    const good = scanArchitectureSource(
      "apps/api/src/utils/portal.ts",
      'import { hasInstanceAdminRole } from "./instance-admin-role";\nexport const isAdmin = (u: { role: string }) => hasInstanceAdminRole(u.role);\n',
    );
    assert.equal(good.length, 0);

    const canonicalFile = scanArchitectureSource(
      "apps/api/src/utils/instance-admin-role.ts",
      'export const check = (u: { role: string }) => u.role === "admin";\n',
    );
    assert.equal(canonicalFile.length, 0);
  });

  it("enforces ADR-001 canonical-billing-status-sets (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/api/src/billing/controllers/other.ts",
      'const S = new Set(["active", "trialing", "past_due", "scheduled_cancel"]);\n',
    );
    assert.ok(bad.some((v) => v.rule === "canonical-billing-status-sets"));

    const good = scanArchitectureSource(
      "apps/api/src/billing/subscription-state.ts",
      'export const S = new Set(["active", "trialing", "past_due"]);\n',
    );
    assert.equal(good.length, 0);
  });

  it("enforces ADR-001 canonical-custom-field-validation (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/api/src/custom-field/set.ts",
      "function isMultiselectEmpty(v: string) { return v.length === 0; }\n",
    );
    assert.ok(bad.some((v) => v.rule === "canonical-custom-field-validation"));

    const good = scanArchitectureSource(
      "apps/api/src/task/validate-task-fields.ts",
      "export function isMultiselectEmpty(v: string) { return v.length === 0; }\n",
    );
    assert.equal(good.length, 0);
  });

  it("enforces ADR-005 no-quills-system-workspace-import-in-routes (negative + positive)", () => {
    const badAliased = scanArchitectureSource(
      "apps/api/src/quills/feedback/core.ts",
      'import { withQuillsSystemWorkspace as sys } from "../../database/quills/client";\nexport const x = sys;\n',
    );
    assert.ok(
      badAliased.some(
        (v) => v.rule === "no-quills-system-workspace-import-in-routes",
      ),
    );

    const goodJob = scanArchitectureSource(
      "apps/api/src/quills/jobs/worker.ts",
      'import { withQuillsSystemWorkspace } from "../../database/quills/client";\nexport const x = withQuillsSystemWorkspace;\n',
    );
    assert.equal(goodJob.length, 0);
  });

  it("enforces ADR-009 strict-hmac-hex-validation (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/api/src/plugins/gitea/utils/verify-signature.ts",
      'export const ok = (sig: string) => Buffer.from(sig, "hex").length === 32;\n',
    );
    assert.ok(bad.some((v) => v.rule === "strict-hmac-hex-validation"));

    const good = scanArchitectureSource(
      "apps/api/src/plugins/gitea/utils/verify-signature.ts",
      'export const ok = (sig: string) => /^[\\da-f]{64}$/i.test(sig) && Buffer.from(sig, "hex").length === 32;\n',
    );
    assert.equal(good.length, 0);
  });

  it("enforces ADR-005 project-move-clears-task-shares (negative + positive)", () => {
    const bad = scanArchitectureSource(
      "apps/api/src/project/controllers/move-project.ts",
      "export async function moveProject(tx: any) { await tx.delete(workspaceMemberProjectTable); }\n",
    );
    assert.ok(bad.some((v) => v.rule === "project-move-clears-task-shares"));

    const good = scanArchitectureSource(
      "apps/api/src/project/controllers/move-project.ts",
      "export async function moveProject(tx: any) { await tx.delete(taskShareTable); }\n",
    );
    assert.equal(good.length, 0);
  });

  it("passes checkArchitecture on real move-project.ts and verify-signature.ts", () => {
    const res = checkArchitecture({
      files: [
        "apps/api/src/project/controllers/move-project.ts",
        "apps/api/src/plugins/gitea/utils/verify-signature.ts",
        "apps/api/src/plugins/tangled/utils/verify-signature.ts",
      ],
    });
    assert.equal(res.ok, true, JSON.stringify(res.violations));
  });

  it("enforces ADR-001/002/003/009 extended architecture rules (negative + positive)", () => {
    const badAuthFallback = scanArchitectureSource(
      "apps/api/src/quills/framework/x.ts",
      'export const s = process.env.AUTH_SECRET || "hardcoded";\n',
    );
    assert.ok(badAuthFallback.some((v) => v.rule === "canonical-auth-secret"));

    const badEcho = scanArchitectureSource(
      "apps/api/src/plugins/github/echo.ts",
      "export function recordOutboundEcho() { return true; }\n",
    );
    assert.ok(badEcho.some((v) => v.rule === "canonical-outbound-echo"));

    const badLike = scanArchitectureSource(
      "apps/api/src/quills/directory/search.ts",
      `export const q = (col: any, term: string) => ilike(col, \`%$${"{term}"}%\`);\n`,
    );
    assert.ok(badLike.some((v) => v.rule === "escaped-like-pattern"));

    const goodLike = scanArchitectureSource(
      "apps/api/src/quills/directory/search.ts",
      `import { escapeLikePattern } from "../../search/like-pattern";\nexport const q = (col: any, term: string) => ilike(col, \`%$${"{escapeLikePattern(term)}"}%\`);\n`,
    );
    assert.equal(goodLike.length, 0);

    const mixedLike = scanArchitectureSource(
      "apps/api/src/quills/directory/search.ts",
      `import { escapeLikePattern } from "../../search/like-pattern";\nexport const q1 = (col: any, term: string) => ilike(col, \`%$${"{escapeLikePattern(term)}"}%\`);\nexport const q2 = (col: any, other: string) => ilike(col, \`%$${"{other}"}%\`);\n`,
    );
    assert.ok(mixedLike.some((v) => v.rule === "escaped-like-pattern"));

    const badQuillsCreateRoute = scanArchitectureSource(
      "apps/api/src/quills/feedback/posts.ts",
      'export const r = createRoute({ method: "get", path: "/x" });\n',
    );
    assert.ok(
      badQuillsCreateRoute.some(
        (v) => v.rule === "quills-route-define-boundary",
      ),
    );

    const badDns = scanArchitectureSource(
      "apps/api/src/utils/fetch.ts",
      'export const run = () => dns.lookup("example.com", { all: true });\n',
    );
    assert.ok(badDns.some((v) => v.rule === "safe-outbound-ssrf-boundary"));

    const goodDns = scanArchitectureSource(
      "apps/api/src/utils/fetch.ts",
      'export const run = () => dns.lookup("example.com", { all: true, family: 0 });\n',
    );
    assert.equal(goodDns.length, 0);

    const badRedis = scanArchitectureSource(
      "apps/api/src/task/cache.ts",
      "export const client = new Redis();\n",
    );
    assert.ok(badRedis.some((v) => v.rule === "optional-redis-boundary"));

    const badMobileImport = scanArchitectureSource(
      "apps/mobile/src/lib/client.ts",
      'import { db } from "../../../api/src/database";\nexport const x = db;\n',
    );
    assert.ok(
      badMobileImport.some((v) => v.rule === "no-mobile-imports-api-runtime"),
    );
  });
});
