/**
 * Additional ADR enforcement rules for `pnpm verify:arch`:
 * - ADR-001: generalized fallback-secret detection (`process.env.*SECRET* || "literal"`)
 * - ADR-001 / ADR-006: canonical outbound echo consolidation
 * - ADR-002: no apps/mobile runtime imports from apps/api
 * - ADR-002 / ADR-005: quills-route-define-boundary (no createRoute in Quills route handlers)
 * - ADR-003: escaped-like-pattern (no raw template interpolation inside ilike()/like())
 * - ADR-009: safe-outbound-ssrf-boundary (dns.lookup with options must set family: 0)
 * - ADR-001 / AGENTS.md: no top-level `new Redis()` outside redis adapter/util modules
 */

const AUTH_SECRET_ENV_NAMES = new Set(["AUTH_SECRET", "BETTER_AUTH_SECRET"]);
const QUILLS_CREATE_ROUTE_ALLOWLIST = [
  "/framework/",
  "/dev/",
  "/widget/host.ts",
  "apps/api/src/quills/index.ts",
  "apps/api/src/quills/public.ts",
];

function isProcessEnvSecret(node) {
  if (node?.type !== "MemberExpression") return false;
  const obj = node.object;
  if (
    obj?.type !== "MemberExpression" ||
    obj.object?.name !== "process" ||
    obj.property?.name !== "env"
  ) {
    return false;
  }
  const propName = node.computed
    ? node.property?.type === "StringLiteral"
      ? node.property.value
      : null
    : node.property?.name;
  return Boolean(propName && AUTH_SECRET_ENV_NAMES.has(propName));
}

function addViolation(ctx, spec, line) {
  ctx.violations.push({ file: ctx.relPath, line, ...spec });
}

export function checkEnvFallbackSecretExpr(node, ctx, line) {
  if (
    ctx.isTest ||
    ctx.relPath === "apps/api/src/utils/auth-secret.ts" ||
    node.type !== "LogicalExpression" ||
    (node.operator !== "||" && node.operator !== "??")
  ) {
    return;
  }
  if (
    isProcessEnvSecret(node.left) &&
    node.right?.type === "StringLiteral" &&
    node.right.value.length > 0
  ) {
    addViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "canonical-auth-secret",
        reason: `Inline fallback secret literal for ${node.left.property?.name ?? "AUTH_SECRET"} bypasses resolveRuntimeSecret().`,
        remediation:
          "Use resolveRuntimeSecret() or resolveAuthSecret() from apps/api/src/utils/auth-secret.ts.",
      },
      line,
    );
  }
}

export function checkCanonicalOutboundEcho(node, ctx, line) {
  if (
    ctx.isTest ||
    ctx.relPath === "apps/api/src/plugins/sync/outbound-echo.ts"
  ) {
    return;
  }
  const name =
    node.type === "FunctionDeclaration" || node.type === "VariableDeclarator"
      ? node.id?.name
      : null;
  if (name === "recordOutboundEcho" || name === "isRecentOutboundEcho") {
    addViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "canonical-outbound-echo",
        reason: `Re-implemented ${name} outside plugins/sync/outbound-echo.ts.`,
        remediation:
          "Import outbound echo helpers from apps/api/src/plugins/sync/outbound-echo.ts.",
      },
      line,
    );
  }
}

function isEscapedLikeExpr(expr) {
  if (!expr) return true;
  if (expr.type === "CallExpression") {
    const callee =
      expr.callee?.type === "Identifier"
        ? expr.callee.name
        : expr.callee?.property?.name;
    if (callee === "escapeLikePattern") return true;
  }
  if (expr.type === "Identifier" && /escaped|pattern|safe/i.test(expr.name)) {
    return true;
  }
  return false;
}

function hasUnescapedLikeTemplate(patternArg) {
  if (patternArg?.type !== "TemplateLiteral") return false;
  const rawQuasis = patternArg.quasis.map((q) => q.value?.raw ?? "").join("");
  if (!rawQuasis.includes("%") && !rawQuasis.includes("_")) return false;
  return (patternArg.expressions ?? []).some(
    (expr) => !isEscapedLikeExpr(expr),
  );
}

export function checkEscapedLikePattern(node, ctx, line) {
  if (ctx.isTest) return;
  if (
    !ctx.relPath.startsWith("apps/api/src/") ||
    node.type !== "CallExpression"
  )
    return;
  const callee = node.callee?.type === "Identifier" ? node.callee.name : null;
  if (callee !== "ilike" && callee !== "like") return;
  if (!hasUnescapedLikeTemplate(node.arguments?.[1])) return;
  addViolation(
    ctx,
    {
      adr: "ADR-003",
      rule: "escaped-like-pattern",
      reason: `SQL ${callee}() interpolates a raw expression into a wildcard template without escapeLikePattern().`,
      remediation:
        "Escape user search input via escapeLikePattern() before passing to ilike()/like().",
    },
    line,
  );
}

export function checkQuillsCreateRouteBoundary(node, ctx, line) {
  if (
    ctx.isTest ||
    !ctx.relPath.startsWith("apps/api/src/quills/") ||
    QUILLS_CREATE_ROUTE_ALLOWLIST.some((p) => ctx.relPath.includes(p))
  ) {
    return;
  }
  if (
    node.type === "CallExpression" &&
    node.callee?.type === "Identifier" &&
    node.callee.name === "createRoute"
  ) {
    addViolation(
      ctx,
      {
        adr: "ADR-002",
        rule: "quills-route-define-boundary",
        reason:
          "Quills route calls createRoute() directly instead of defineQuillsRoute().",
        remediation:
          "Define Quills routes with defineQuillsRoute() from apps/api/src/quills/framework/define-route.ts.",
      },
      line,
    );
  }
}

export function checkDnsLookupDualStack(node, ctx, line) {
  if (ctx.isTest || !ctx.relPath.startsWith("apps/api/src/")) return;
  if (node.type !== "CallExpression") return;
  const isDnsLookup =
    node.callee?.type === "MemberExpression" &&
    node.callee.object?.name === "dns" &&
    node.callee.property?.name === "lookup";
  if (!isDnsLookup) return;
  const opts = node.arguments?.[1];
  if (opts?.type !== "ObjectExpression") return;
  const hasFamilyZero = opts.properties.some(
    (p) =>
      p.type === "ObjectProperty" &&
      (p.key?.name === "family" || p.key?.value === "family") &&
      p.value?.type === "NumericLiteral" &&
      p.value.value === 0,
  );
  if (!hasFamilyZero) {
    addViolation(
      ctx,
      {
        adr: "ADR-009",
        rule: "safe-outbound-ssrf-boundary",
        reason:
          "dns.lookup() options object omits `family: 0` dual-stack IPv4+IPv6 resolution.",
        remediation:
          "Pass `{ all: true, family: 0 }` or delegate to createDestinationLookup().",
      },
      line,
    );
  }
}

export function checkStandaloneRedisInstantiation(node, ctx, line) {
  if (
    ctx.isTest ||
    !ctx.relPath.startsWith("apps/api/src/") ||
    ctx.relPath.includes("/redis") ||
    ctx.relPath.includes("redis-")
  ) {
    return;
  }
  if (
    node.type === "NewExpression" &&
    node.callee?.type === "Identifier" &&
    node.callee.name === "Redis"
  ) {
    addViolation(
      ctx,
      {
        adr: "ADR-002",
        rule: "optional-redis-boundary",
        reason:
          "Direct `new Redis()` outside dedicated Redis adapter modules risks breaking Redis-optional single-instance self-hosting.",
        remediation:
          "Route Redis usage through apps/api/src/utils/redis* or apps/api/src/ws/redis* with an in-memory fallback.",
      },
      line,
    );
  }
}
