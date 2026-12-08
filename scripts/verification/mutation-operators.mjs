import { parse } from "@babel/parser";
import { childNodes, isNode } from "../guardrails/ast-utils.mjs";

export const DEFAULT_MAX_PER_TARGET = 15;

const PARSE_PLUGINS = [
  "typescript",
  "jsx",
  "decorators-legacy",
  "importAttributes",
];

const BINARY_FLIPS = {
  "===": "!==",
  "!==": "===",
  "==": "!=",
  "!=": "==",
  "<": ">=",
  ">": "<=",
  "<=": ">",
  ">=": "<",
  "+": "-",
  "-": "+",
};
const LOGICAL_FLIPS = { "&&": "||", "||": "&&" };
const SKIP_NODE_TYPES = new Set([
  "ImportDeclaration",
  "ExportAllDeclaration",
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
  "TSTypeAnnotation",
  "TSTypeParameterInstantiation",
  "TSTypeParameterDeclaration",
]);

function parseStrict(source) {
  return parse(source, {
    sourceType: "unambiguous",
    allowReturnOutsideFunction: true,
    plugins: PARSE_PLUGINS,
    errorRecovery: false,
  });
}

function isParseable(source) {
  try {
    parseStrict(source);
    return true;
  } catch {
    // Mutant produced invalid syntax.
    return false;
  }
}

function replaceSpan(source, start, end, replacement) {
  return source.slice(0, start) + replacement + source.slice(end);
}

function isStringLike(node) {
  return node?.type === "StringLiteral" || node?.type === "TemplateLiteral";
}

function isStringArithmetic(node) {
  return (
    node.type === "BinaryExpression" &&
    (node.operator === "+" || node.operator === "-") &&
    (isStringLike(node.left) || isStringLike(node.right))
  );
}

function collectNullishCoalescing(node, source, out) {
  const right = source.slice(node.right.start, node.right.end);
  out.push({
    kind: "nullish-coalescing",
    line: node.loc?.start.line ?? 1,
    description: "?? -> right fallback",
    mutatedSource: replaceSpan(source, node.start, node.end, `(${right})`),
  });
}

function collectBinaryOrLogical(node, source, out) {
  const isBin = node.type === "BinaryExpression";
  if (!isBin && node.operator === "??") {
    collectNullishCoalescing(node, source, out);
    return;
  }
  const flipped = (isBin ? BINARY_FLIPS : LOGICAL_FLIPS)[node.operator];
  if (!flipped || isStringArithmetic(node)) return;
  const opIdx = source.indexOf(node.operator, node.left.end);
  if (opIdx < 0 || opIdx >= node.right.start) return;
  out.push({
    kind: isBin ? "binary-operator" : "logical-operator",
    line: node.loc?.start.line ?? 1,
    description: `${node.operator} -> ${flipped}`,
    mutatedSource: replaceSpan(
      source,
      opIdx,
      opIdx + node.operator.length,
      flipped,
    ),
  });
}

function collectUnaryOrBoolean(node, source, out) {
  if (node.type === "UnaryExpression" && node.operator === "!" && node.prefix) {
    const inner = source.slice(node.argument.start, node.argument.end);
    out.push({
      kind: "unary-negation",
      line: node.loc?.start.line ?? 1,
      description: "remove unary !",
      mutatedSource: replaceSpan(source, node.start, node.end, `(${inner})`),
    });
  } else if (node.type === "BooleanLiteral") {
    const flipped = node.value ? "false" : "true";
    out.push({
      kind: "boolean-literal",
      line: node.loc?.start.line ?? 1,
      description: `${node.value} -> ${flipped}`,
      mutatedSource: replaceSpan(source, node.start, node.end, flipped),
    });
  }
}

function collectGuardRemoval(node, source, out) {
  const cons = node.consequent;
  const stmt =
    cons?.type === "BlockStatement"
      ? cons.body.length === 1
        ? cons.body[0]
        : null
      : cons;
  if (!stmt) return;
  const line = stmt.loc?.start.line ?? node.loc?.start.line ?? 1;
  if (stmt.type === "ThrowStatement") {
    out.push({
      kind: "guard-removal",
      line,
      description: "remove throw guard",
      mutatedSource: replaceSpan(source, cons.start, cons.end, "{}"),
    });
  } else if (
    stmt.type === "ReturnStatement" &&
    stmt.argument?.type === "BooleanLiteral" &&
    stmt.argument.value === false
  ) {
    out.push({
      kind: "guard-removal",
      line,
      description: "remove return false guard",
      mutatedSource: replaceSpan(source, cons.start, cons.end, "{}"),
    });
  }
}

function isSecurityOrStatusArray(ancestors) {
  let parent = null;
  for (let i = ancestors.length - 1; i >= 0; i -= 1) {
    if (
      ancestors[i].type !== "TSAsExpression" &&
      ancestors[i].type !== "TSSatisfiesExpression"
    ) {
      parent = ancestors[i];
      break;
    }
  }
  if (!parent) return false;
  if (
    parent.type === "NewExpression" &&
    parent.callee?.type === "Identifier" &&
    parent.callee.name === "Set"
  ) {
    return true;
  }
  return (
    parent.type === "VariableDeclarator" &&
    parent.id?.type === "Identifier" &&
    /^[A-Z][A-Z0-9_]+$/.test(parent.id.name)
  );
}

function collectSetMutations(node, ancestors, source, out) {
  if (!isSecurityOrStatusArray(ancestors)) return;
  for (const elem of node.elements ?? []) {
    if (elem?.type !== "StringLiteral" || elem.value.length === 0) continue;
    out.push({
      kind: "set-element",
      line: elem.loc?.start.line ?? 1,
      description: `mutate "${elem.value}"`,
      mutatedSource: replaceSpan(
        source,
        elem.start,
        elem.end,
        JSON.stringify(`__mutated_${elem.value}`),
      ),
    });
  }
}

const NODE_HANDLERS = {
  BinaryExpression: (n, _a, s, o) => collectBinaryOrLogical(n, s, o),
  LogicalExpression: (n, _a, s, o) => collectBinaryOrLogical(n, s, o),
  UnaryExpression: (n, _a, s, o) => collectUnaryOrBoolean(n, s, o),
  BooleanLiteral: (n, _a, s, o) => collectUnaryOrBoolean(n, s, o),
  IfStatement: (n, _a, s, o) => collectGuardRemoval(n, s, o),
  ArrayExpression: (n, a, s, o) => collectSetMutations(n, a, s, o),
};

function visitForMutations(node, ancestors, source, out) {
  if (!isNode(node) || SKIP_NODE_TYPES.has(node.type)) return;
  const handler = NODE_HANDLERS[node.type];
  if (handler) handler(node, ancestors, source, out);
  ancestors.push(node);
  for (const child of childNodes(node))
    visitForMutations(child, ancestors, source, out);
  ancestors.pop();
}

export function generateMutations(source, maxMutants = DEFAULT_MAX_PER_TARGET) {
  const ast = parseStrict(source);
  const raw = [];
  visitForMutations(ast.program, [], source, raw);
  const seen = new Set([source]);
  const valid = [];
  for (const candidate of raw) {
    if (
      seen.has(candidate.mutatedSource) ||
      !isParseable(candidate.mutatedSource)
    )
      continue;
    seen.add(candidate.mutatedSource);
    valid.push(candidate);
  }
  const picked =
    valid.length <= maxMutants
      ? valid
      : Array.from(
          { length: maxMutants },
          (_, i) => valid[Math.floor((i * valid.length) / maxMutants)],
        );
  return picked.map((item, idx) => ({
    id: `M${String(idx + 1).padStart(2, "0")}`,
    ...item,
  }));
}
