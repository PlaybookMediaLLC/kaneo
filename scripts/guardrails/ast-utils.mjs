const COMPLEXITY_NODES = new Set([
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "ConditionalExpression",
  "CatchClause",
]);

const NESTING_NODES = new Set([
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "SwitchStatement",
  "TryStatement",
]);

const FUNCTION_NODES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ObjectMethod",
  "ClassMethod",
]);

const DB_METHODS = new Set([
  "select",
  "selectDistinct",
  "selectDistinctOn",
  "insert",
  "update",
  "delete",
  "execute",
  "query",
]);

const DRIZZLE_RELATIONAL_METHODS = new Set(["findFirst", "findMany"]);
const DB_RECEIVERS = new Set(["db", "tx", "pool", "client"]);
const COMPONENT_WRAPPERS = new Set(["memo", "forwardRef"]);

export const LOOP_NODES = new Set([
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
]);

export function isNode(value) {
  return Boolean(
    value && typeof value === "object" && typeof value.type === "string",
  );
}

export function isFunctionNode(node) {
  return FUNCTION_NODES.has(node.type);
}

export function childNodes(node) {
  const result = [];
  for (const [key, value] of Object.entries(node)) {
    if (
      key === "loc" ||
      key === "start" ||
      key === "end" ||
      key === "comments"
    ) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) result.push(item);
      }
    } else if (isNode(value)) {
      result.push(value);
    }
  }
  return result;
}

function isComponentWrapperCall(node) {
  if (node?.type !== "CallExpression") return false;
  if (node.callee?.type === "Identifier") {
    return COMPONENT_WRAPPERS.has(node.callee.name);
  }
  if (node.callee?.type === "MemberExpression") {
    return COMPONENT_WRAPPERS.has(node.callee.property?.name);
  }
  return false;
}

export function resolveFunctionName(node, ancestors) {
  if (node.id?.name) return node.id.name;
  if (node.key?.name) return node.key.name;
  let parent = ancestors.at(-1);
  let idx = ancestors.length - 1;
  while (isComponentWrapperCall(parent) && idx > 0) {
    idx -= 1;
    parent = ancestors[idx];
  }
  if (parent?.type === "VariableDeclarator" && parent.id?.name) {
    return parent.id.name;
  }
  if (parent?.type === "ObjectProperty" && parent.key?.name) {
    return parent.key.name;
  }
  return "<anonymous>";
}

export function isReactComponent(name, filePath) {
  return /\.[jt]sx$/.test(filePath) && /^[A-Z][A-Za-z0-9]*$/.test(name);
}

function complexityDelta(node) {
  if (COMPLEXITY_NODES.has(node.type)) return 1;
  if (node.type === "SwitchCase" && node.test !== null) return 1;
  if (
    node.type === "LogicalExpression" &&
    (node.operator === "&&" || node.operator === "||" || node.operator === "??")
  ) {
    return 1;
  }
  return 0;
}

export function measureFunctionMetrics(fnNode) {
  let complexity = 1;
  let maxDepth = 0;

  function walkBody(node, depth) {
    if (!isNode(node) || (node !== fnNode && isFunctionNode(node))) return;
    complexity += complexityDelta(node);
    const nextDepth = NESTING_NODES.has(node.type) ? depth + 1 : depth;
    if (nextDepth > maxDepth) maxDepth = nextDepth;

    for (const child of childNodes(node)) {
      const isElseIf =
        node.type === "IfStatement" &&
        child === node.alternate &&
        child.type === "IfStatement";
      walkBody(child, isElseIf ? depth : nextDepth);
    }
  }

  walkBody(fnNode.body, 0);
  const startLine = fnNode.loc?.start.line ?? 1;
  const endLine = fnNode.loc?.end.line ?? startLine;
  return {
    lines: endLine - startLine + 1,
    complexity,
    maxDepth,
    params: fnNode.params?.length ?? 0,
    line: startLine,
  };
}

export function isDbReceiver(node) {
  if (!node) return false;
  if (node.type === "Identifier") return DB_RECEIVERS.has(node.name);
  if (node.type === "MemberExpression") {
    return DB_RECEIVERS.has(node.property?.name);
  }
  return false;
}

export function extractTableName(node) {
  if (node?.type === "Identifier") return node.name;
  if (
    node?.type === "MemberExpression" &&
    node.property?.type === "Identifier"
  ) {
    return node.property.name;
  }
  return null;
}

export function isDrizzleRelationalQueryCall(callNode) {
  if (
    callNode?.type !== "CallExpression" ||
    callNode.callee?.type !== "MemberExpression"
  ) {
    return false;
  }
  const method = callNode.callee.property?.name;
  const tableMember = callNode.callee.object;
  if (
    !DRIZZLE_RELATIONAL_METHODS.has(method) ||
    tableMember?.type !== "MemberExpression"
  ) {
    return false;
  }
  const queryMember = tableMember.object;
  return (
    queryMember?.type === "MemberExpression" &&
    queryMember.property?.name === "query" &&
    isDbReceiver(queryMember.object)
  );
}

export function containsDbQueryCall(node) {
  let found = false;
  function visit(current) {
    if (found || !isNode(current)) return;
    if (
      current.type === "CallExpression" &&
      current.callee?.type === "MemberExpression"
    ) {
      const prop = current.callee.property?.name;
      const isDirectDb =
        DB_METHODS.has(prop) && isDbReceiver(current.callee.object);
      if (isDirectDb || isDrizzleRelationalQueryCall(current)) {
        found = true;
        return;
      }
    }
    for (const child of childNodes(current)) visit(child);
  }
  visit(node);
  return found;
}

export function chainHasMethod(rootCall, targetMethods) {
  let current = rootCall;
  while (current) {
    if (
      current.type === "CallExpression" &&
      current.callee?.type === "MemberExpression" &&
      targetMethods.has(current.callee.property?.name)
    ) {
      return true;
    }
    current = current.callee?.object ?? null;
  }
  return false;
}

export function findEnclosingCallChain(ancestors) {
  let top = ancestors.at(-1);
  for (let idx = ancestors.length - 2; idx >= 0; idx -= 1) {
    const node = ancestors[idx];
    if (node.type === "MemberExpression" && node.object === top) {
      top = node;
    } else if (node.type === "CallExpression" && node.callee === top) {
      top = node;
    } else {
      break;
    }
  }
  return top;
}

export function isInsideSameFunctionLoop(ancestors) {
  for (let idx = ancestors.length - 1; idx >= 0; idx -= 1) {
    if (isFunctionNode(ancestors[idx])) return false;
    if (LOOP_NODES.has(ancestors[idx].type)) return true;
  }
  return false;
}
