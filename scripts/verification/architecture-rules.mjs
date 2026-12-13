import { posix } from "node:path";

const STRICT_HEX_RE =
  /\^.*(?:\[\\da-f\]|\[0-9a-f\]|\[0-9a-fA-F\]|\[a-f0-9\]|\[a-fA-F0-9\])\{64\}\)?\$/;

export function normalizeRel(filePath) {
  return String(filePath).replace(/\\/g, "/").replace(/^\.\//, "");
}

function isTypeOnlyImport(node) {
  if (node.importKind === "type" || node.exportKind === "type") return true;
  if (node.type === "ImportDeclaration" && node.specifiers?.length > 0) {
    return node.specifiers.every((spec) => spec.importKind === "type");
  }
  return false;
}

function resolveImportArea(fromRel, specifier) {
  if (specifier === "@kaneo/api" || specifier.startsWith("@kaneo/api/"))
    return "api";
  if (specifier === "@kaneo/web" || specifier.startsWith("@kaneo/web/"))
    return "web";
  if (/(?:^|\/)apps\/api(?:\/|$)/.test(specifier)) return "api";
  if (/(?:^|\/)apps\/web(?:\/|$)/.test(specifier)) return "web";
  if (!specifier.startsWith(".")) return null;
  const target = normalizeRel(posix.join(posix.dirname(fromRel), specifier));
  if (target === "apps/api" || target.startsWith("apps/api/")) return "api";
  if (target === "apps/web" || target.startsWith("apps/web/")) return "web";
  return null;
}

function getModuleImportInfo(node) {
  const isStatic =
    node.type === "ImportDeclaration" ||
    node.type === "ExportNamedDeclaration" ||
    node.type === "ExportAllDeclaration";
  if (isStatic && node.source?.type === "StringLiteral") {
    return { specifier: node.source.value, typeOnly: isTypeOnlyImport(node) };
  }
  if (
    node.type === "ImportExpression" &&
    node.source?.type === "StringLiteral"
  ) {
    return { specifier: node.source.value, typeOnly: false };
  }
  if (
    node.type === "CallExpression" &&
    node.callee?.type === "Import" &&
    node.arguments?.[0]?.type === "StringLiteral"
  ) {
    return { specifier: node.arguments[0].value, typeOnly: false };
  }
  return null;
}

function addLawViolation(ctx, spec, line) {
  ctx.violations.push({ file: ctx.relPath, line, ...spec });
}

function checkClientToApiImport(ctx, info, area, line) {
  if (area !== "api" || info.typeOnly) return;
  const isWeb = ctx.relPath.startsWith("apps/web/src/");
  const isMobile = ctx.relPath.startsWith("apps/mobile/src/");
  if (!isWeb && !isMobile) return;
  addLawViolation(
    ctx,
    {
      adr: "ADR-002",
      rule: isMobile
        ? "no-mobile-imports-api-runtime"
        : "no-web-imports-api-runtime",
      reason: `${isMobile ? "Mobile" : "Web"} module imports runtime code from API via "${info.specifier}".`,
      remediation: isMobile
        ? "Talk to the API over HTTP via apps/mobile/src/lib/api/ or use type-only imports."
        : "Use @kaneo/libs client or type-only imports (`import type`).",
    },
    line,
  );
}

function checkPackageToAppImport(ctx, info, line) {
  if (!ctx.relPath.startsWith("packages/") || ctx.isTest) return;
  const allowedLibsType =
    ctx.relPath.startsWith("packages/libs/") &&
    info.typeOnly &&
    (info.specifier === "@kaneo/api" ||
      info.specifier.startsWith("@kaneo/api/"));
  if (allowedLibsType) return;
  addLawViolation(
    ctx,
    {
      adr: "ADR-002",
      rule: "no-package-imports-app",
      reason: `Shared package imports application code from "${info.specifier}".`,
      remediation:
        "Keep packages/* independent of apps/api and apps/web runtime modules.",
    },
    line,
  );
}

export function checkLayerBoundaryImport(node, ctx, line) {
  const info = getModuleImportInfo(node);
  if (!info) return;
  const area = resolveImportArea(ctx.relPath, info.specifier);
  if (!area) return;
  checkClientToApiImport(ctx, info, area, line);
  checkPackageToAppImport(ctx, info, line);
}

export function checkFallbackSecret(node, ctx, line) {
  if (ctx.isTest) return;
  const text =
    node.type === "StringLiteral"
      ? node.value
      : node.type === "TemplateElement"
        ? (node.value?.raw ?? "")
        : "";
  if (!text) return;
  if (
    /fallback-secret|dev-local-storage-fallback/i.test(text) ||
    (/change-me/i.test(text) && ctx.mentionsAuthSecret)
  ) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "no-hardcoded-fallback-secret",
        reason: `Hardcoded fallback secret literal "${text.slice(0, 60)}" detected.`,
        remediation:
          "Resolve secrets via canonical resolveRuntimeSecret() / resolveAuthSecret().",
      },
      line,
    );
  }
}

function isRoleMember(node) {
  if (node?.type !== "MemberExpression") return false;
  if (!node.computed && node.property?.name === "role") return true;
  return (
    node.computed &&
    node.property?.type === "StringLiteral" &&
    node.property.value === "role"
  );
}

export function checkInstanceAdminRole(node, ctx, line) {
  if (!ctx.checkAdminRole || node.type !== "BinaryExpression") return;
  if (!["===", "!==", "==", "!="].includes(node.operator)) return;
  const isAdmin = (n) => n?.type === "StringLiteral" && n.value === "admin";
  if (
    (isRoleMember(node.left) && isAdmin(node.right)) ||
    (isRoleMember(node.right) && isAdmin(node.left))
  ) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "canonical-instance-admin-check",
        reason:
          'Raw `.role === "admin"` / `.role !== "admin"` comparison misses multi-role admin strings.',
        remediation:
          "Use hasInstanceAdminRole() or instanceAdminRoleSql() from apps/api/src/utils/instance-admin-role.ts.",
      },
      line,
    );
  }
}

function isDuplicatedBillingSet(node) {
  if (node.type !== "ArrayExpression") return false;
  const elems = node.elements ?? [];
  if (
    (elems.length !== 3 && elems.length !== 4) ||
    !elems.every((el) => el?.type === "StringLiteral")
  )
    return false;
  const vals = new Set(elems.map((el) => el.value));
  const hasCore =
    vals.has("active") && vals.has("trialing") && vals.has("past_due");
  return (
    hasCore &&
    vals.size === elems.length &&
    (elems.length === 3 || vals.has("scheduled_cancel"))
  );
}

export function checkBillingStatusSet(node, ctx, line) {
  if (
    ctx.isTest ||
    ctx.relPath === "apps/api/src/billing/subscription-state.ts"
  )
    return;
  if (isDuplicatedBillingSet(node)) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "canonical-billing-status-sets",
        reason:
          "Duplicated billing subscription status set outside subscription-state.ts.",
        remediation:
          "Import status sets and helpers from apps/api/src/billing/subscription-state.ts.",
      },
      line,
    );
  }
}

export function checkCustomFieldDuplication(node, ctx, line) {
  if (ctx.isTest || ctx.relPath === "apps/api/src/task/validate-task-fields.ts")
    return;
  const isDup =
    (node.type === "FunctionDeclaration" &&
      node.id?.name === "isMultiselectEmpty") ||
    (node.type === "VariableDeclarator" &&
      node.id?.name === "isMultiselectEmpty");
  if (isDup) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-001",
        rule: "canonical-custom-field-validation",
        reason:
          "Re-implemented isMultiselectEmpty outside validate-task-fields.ts.",
        remediation:
          "Delegate custom field validation to apps/api/src/task/validate-task-fields.ts.",
      },
      line,
    );
  }
}

export function checkQuillsSystemImport(node, ctx, line) {
  if (!ctx.isQuillsRoute || node.type !== "ImportDeclaration") return;
  for (const spec of node.specifiers ?? []) {
    const importedName = spec.imported?.name ?? spec.imported?.value;
    if (
      spec.type === "ImportSpecifier" &&
      importedName === "withQuillsSystemWorkspace"
    ) {
      addLawViolation(
        ctx,
        {
          adr: "ADR-005",
          rule: "no-quills-system-workspace-import-in-routes",
          reason:
            "Quills route imports withQuillsSystemWorkspace, bypassing scoped request RLS.",
          remediation:
            "Execute Quills route queries through defineQuillsRoute / withQuillsRequest.",
        },
        line,
      );
    }
  }
}

function hasStrictHexRegexNode(node) {
  if (node.type === "RegExpLiteral") return STRICT_HEX_RE.test(node.pattern);
  if (node.type === "NewExpression" && node.callee?.name === "RegExp") {
    const arg = node.arguments?.[0];
    return arg?.type === "StringLiteral" && STRICT_HEX_RE.test(arg.value);
  }
  return false;
}

export function trackHmacUsage(node, ctx, line) {
  if (!ctx.isVerifySigFile) return;
  if (
    node.type === "CallExpression" &&
    node.callee?.object?.name === "Buffer" &&
    node.callee?.property?.name === "from" &&
    node.arguments?.[1]?.value === "hex"
  ) {
    ctx.hexBufferLines.push(line);
  }
  if (hasStrictHexRegexNode(node)) ctx.hasStrictHexRegex = true;
}

export function trackProjectMoveDelete(node, ctx) {
  if (!ctx.isMoveProjectFile || node.type !== "CallExpression") return;
  if (
    node.callee?.property?.name === "delete" &&
    node.arguments?.[0]?.name === "taskShareTable"
  ) {
    ctx.hasTaskShareDelete = true;
  }
}

export function finalizeFileRules(ctx) {
  if (
    ctx.isVerifySigFile &&
    ctx.hexBufferLines.length > 0 &&
    !ctx.hasStrictHexRegex
  ) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-009",
        rule: "strict-hmac-hex-validation",
        reason:
          'Buffer.from(..., "hex") used without strict 64-character hex regex validation.',
        remediation:
          "Validate signatures against /^[\\da-f]{64}$/i (or ^[0-9a-f]{64}$) before decoding hex.",
      },
      ctx.hexBufferLines[0],
    );
  }
  if (ctx.isMoveProjectFile && !ctx.hasTaskShareDelete) {
    addLawViolation(
      ctx,
      {
        adr: "ADR-005",
        rule: "project-move-clears-task-shares",
        reason:
          "move-project.ts does not delete source-workspace taskShareTable rows.",
        remediation:
          "Delete taskShareTable rows for the moved project and source workspace inside moveProject.",
      },
      1,
    );
  }
}
