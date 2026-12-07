import {
  chainHasMethod,
  containsDbQueryCall,
  extractTableName,
  findEnclosingCallChain,
  isDrizzleRelationalQueryCall,
  isInsideSameFunctionLoop,
} from "./ast-utils.mjs";

const HOT_UNBOUNDED_TABLES = new Set([
  "taskTable",
  "activityTable",
  "commentTable",
  "notificationTable",
  "adminAuditLogTable",
]);

const BOUNDED_CHAIN_METHODS = new Set([
  "limit",
  "groupBy",
  "delete",
  "update",
  "returning",
]);

const QUILLS_PRIVILEGED_SQL_REGEX =
  /\b(?:SET\s+(?:LOCAL\s+|SESSION\s+)?ROLE|RESET\s+ROLE|(?:DISABLE|NO\s+FORCE)\s+ROW\s+LEVEL\s+SECURITY|SET\s+(?:LOCAL\s+|SESSION\s+)?quills\.workspace_id)\b|set_config\s*\(\s*['"]quills\.workspace_id['"]/i;

function extractStaticText(node) {
  if (!node) return null;
  if (node.type === "StringLiteral") return node.value;
  if (node.type === "TemplateLiteral") {
    return node.quasis.map((q) => q.value?.raw ?? "").join(" ");
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    const left = extractStaticText(node.left);
    const right = extractStaticText(node.right);
    if (left != null || right != null) {
      return `${left ?? ""}${right ?? ""}`;
    }
  }
  return null;
}

export function checkPrivilegedSqlLiteral(node, context, line, findings) {
  if (context.isTest || !context.isApiSrc || context.isQuillsDbInfra) return;
  if (
    node.type !== "StringLiteral" &&
    node.type !== "TemplateLiteral" &&
    node.type !== "BinaryExpression"
  ) {
    return;
  }
  const text = extractStaticText(node);
  if (!text || !QUILLS_PRIVILEGED_SQL_REGEX.test(text)) return;

  findings.push({
    rule: "quills-privileged-sql",
    file: context.filePath,
    line,
    symbol: `L${line}`,
    message:
      "SET ROLE / RESET ROLE / RLS disable / quills.workspace_id GUC tampering is forbidden outside database/quills.",
  });
}

function hasAllowUnboundedComment(context, startLine, snippet) {
  if (snippet.includes("guardrails-allow-unbounded")) return true;
  const prevLine = context.lines[Math.max(0, startLine - 2)] ?? "";
  return prevLine.includes("guardrails-allow-unbounded");
}

function isAllowedUnboundedSnippet(tableName, context, startLine, snippet) {
  if (/\bcount\s*\(|count\(\*\)|\.delete\(|\.update\(/.test(snippet)) {
    return true;
  }
  const pkRegex = new RegExp(`\\beq\\(\\s*(?:\\w+\\.)?${tableName}\\.id\\s*,`);
  return (
    pkRegex.test(snippet) ||
    hasAllowUnboundedComment(context, startLine, snippet)
  );
}

function checkUnboundedRelationalFindMany(node, context, line, findings) {
  if (!isDrizzleRelationalQueryCall(node)) return false;
  if (node.callee.property?.name !== "findMany") return false;
  const tableName = node.callee.object?.property?.name;
  if (!HOT_UNBOUNDED_TABLES.has(tableName)) return false;
  const arg0 = node.arguments?.[0];
  const hasLimitProp =
    arg0?.type === "ObjectExpression" &&
    arg0.properties.some(
      (p) => p.type === "ObjectProperty" && p.key?.name === "limit",
    );
  const snippet =
    node.start != null && node.end != null
      ? context.source.slice(node.start, node.end)
      : "";
  if (!hasLimitProp && !hasAllowUnboundedComment(context, line, snippet)) {
    findings.push({
      rule: "unbounded-hot-query",
      file: context.filePath,
      line,
      symbol: `${tableName}@L${line}`,
      message: `Relational findMany on "${tableName}" has no limit option. Bound list queries to prevent unbounded scans.`,
    });
  }
  return true;
}

function isFromTableCall(node) {
  return (
    node.type === "CallExpression" &&
    node.callee?.type === "MemberExpression" &&
    node.callee.property?.name === "from" &&
    node.arguments?.length === 1
  );
}

function checkUnboundedHotQuery(node, ancestors, context, line, findings) {
  if (checkUnboundedRelationalFindMany(node, context, line, findings)) return;
  if (!isFromTableCall(node)) return;

  const tableName = extractTableName(node.arguments[0]);
  if (!tableName || !HOT_UNBOUNDED_TABLES.has(tableName)) return;

  const topCall = findEnclosingCallChain([...ancestors, node]);
  if (chainHasMethod(topCall, BOUNDED_CHAIN_METHODS)) return;
  const snippet =
    topCall?.start != null && topCall?.end != null
      ? context.source.slice(topCall.start, topCall.end)
      : "";
  const startLine = topCall?.loc?.start.line ?? line;
  if (!isAllowedUnboundedSnippet(tableName, context, startLine, snippet)) {
    findings.push({
      rule: "unbounded-hot-query",
      file: context.filePath,
      line,
      symbol: `${tableName}@L${line}`,
      message: `Query on "${tableName}" has no .limit(). Bound list queries to prevent unbounded scans.`,
    });
  }
}

export function checkApiQueryPatterns(
  node,
  ancestors,
  context,
  line,
  findings,
) {
  if (context.isTest || !context.isApiSrc) return;
  if (
    node.type === "AwaitExpression" &&
    isInsideSameFunctionLoop(ancestors) &&
    containsDbQueryCall(node.argument)
  ) {
    findings.push({
      rule: "n-plus-one-db-loop",
      file: context.filePath,
      line,
      symbol: `db-in-loop@L${line}`,
      message:
        "Database query awaited inside a loop risks N+1 latency. Batch with inArray() or a single SQL statement.",
    });
    return;
  }
  checkUnboundedHotQuery(node, ancestors, context, line, findings);
}
