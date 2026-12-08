import { parse } from "@babel/parser";
import {
  checkApiQueryPatterns,
  checkPrivilegedSqlLiteral,
} from "./ast-db-rules.mjs";
import {
  childNodes,
  isFunctionNode,
  isNode,
  isReactComponent,
  measureFunctionMetrics,
  resolveFunctionName,
} from "./ast-utils.mjs";

const PARSE_PLUGINS = [
  "typescript",
  "jsx",
  "decorators-legacy",
  "importAttributes",
];

const BARE_SUPPRESSION_REGEX =
  /@ts-ignore|@ts-nocheck|@ts-expect-error\s*$|eslint-disable(?!-next-line\s+\S+\s+--\s+\S)|oxlint-disable(?!-next-line\s+\S+\s+--\s+\S)/;

function buildContext(filePath, source) {
  const isTest = /\.(test|spec)\.[cm]?[jt]sx?$|\b__tests__\b/.test(filePath);
  const isAppSrc =
    filePath.startsWith("apps/api/src/") ||
    filePath.startsWith("apps/web/src/");
  const isApiSrc = filePath.startsWith("apps/api/src/");
  const isQuillsDbInfra = filePath.startsWith("apps/api/src/database/quills/");
  const isQuillsRoute =
    filePath.startsWith("apps/api/src/quills/") &&
    !filePath.includes("/jobs/") &&
    !filePath.includes("/engine/") &&
    !filePath.includes("/test/") &&
    !filePath.includes("/framework/") &&
    !filePath.includes("/transfer/") &&
    !filePath.includes("/privacy/") &&
    !filePath.endsWith("-job.ts") &&
    !filePath.endsWith("/job.ts");
  return {
    filePath,
    source,
    lines: source.split("\n"),
    isTest,
    isAppSrc,
    isApiSrc,
    isQuillsDbInfra,
    isQuillsRoute,
  };
}

function hasCatchComment(catchNode, source) {
  const { body } = catchNode;
  if (!body || body.start == null || body.end == null) return false;
  const slice = source.slice(body.start, body.end);
  return slice.includes("//") || slice.includes("/*");
}

function scanCommentSuppressions(ast, context, findings) {
  if (context.isTest) return;
  for (const comment of ast.comments ?? []) {
    const value = String(comment.value ?? "");
    if (BARE_SUPPRESSION_REGEX.test(value)) {
      const lineNo = comment.loc?.start.line ?? 1;
      findings.push({
        rule: "unsafe-suppression",
        file: context.filePath,
        line: lineNo,
        symbol: `L${lineNo}`,
        message:
          "Avoid suppressing TypeScript or linter errors; fix the root cause.",
      });
    }
  }
}

function checkStructuralBudget(fnNode, name, filePath, structural, findings) {
  const metrics = measureFunctionMetrics(fnNode);
  const maxLines = isReactComponent(name, filePath)
    ? structural.maxComponentLines
    : structural.maxFunctionLines;
  const checks = [
    [
      metrics.lines > maxLines,
      "max-function-lines",
      `Function "${name}" is ${metrics.lines} lines (limit ${maxLines}). Split into focused helpers.`,
    ],
    [
      metrics.complexity > structural.maxCyclomaticComplexity,
      "max-cyclomatic-complexity",
      `Function "${name}" has cyclomatic complexity ${metrics.complexity} (limit ${structural.maxCyclomaticComplexity}).`,
    ],
    [
      metrics.maxDepth > structural.maxNestingDepth,
      "max-nesting-depth",
      `Function "${name}" has nesting depth ${metrics.maxDepth} (limit ${structural.maxNestingDepth}). Use early returns.`,
    ],
    [
      metrics.params > structural.maxParams,
      "max-params",
      `Function "${name}" accepts ${metrics.params} parameters (limit ${structural.maxParams}). Use an options object.`,
    ],
  ];
  for (const [violated, rule, message] of checks) {
    if (violated) {
      findings.push({
        rule,
        file: filePath,
        line: metrics.line,
        symbol: name,
        message,
      });
    }
  }
}

function checkRuntimeHygiene(node, context, line, findings) {
  const { filePath, source, isTest, isAppSrc } = context;
  if (
    !isTest &&
    isAppSrc &&
    node.type === "CatchClause" &&
    node.body?.body?.length === 0 &&
    !hasCatchComment(node, source)
  ) {
    findings.push({
      rule: "silent-catch",
      file: filePath,
      line,
      symbol: `catch@L${line}`,
      message:
        "Empty catch block silently swallows errors. Handle, log, or document why ignoring is safe.",
    });
  }
  if (
    !isTest &&
    node.type === "TSAsExpression" &&
    node.typeAnnotation?.type === "TSAnyKeyword"
  ) {
    findings.push({
      rule: "no-as-any",
      file: filePath,
      line,
      symbol: `as-any@L${line}`,
      message:
        'Avoid "as any" type escapes; narrow types explicitly or use unknown.',
    });
  }
  if (!isTest && isAppSrc && node.type === "DebuggerStatement") {
    findings.push({
      rule: "no-debugger",
      file: filePath,
      line,
      symbol: `debugger@L${line}`,
      message: "Remove debugger statements from application source.",
    });
  }
}

const SKIP_OR_FOCUS_CALLEES = new Set([
  "xit",
  "xtest",
  "xdescribe",
  "fit",
  "fdescribe",
]);

function hasSkipOption(args) {
  const opt = args?.[1];
  if (opt?.type !== "ObjectExpression") return false;
  return opt.properties.some(
    (prop) =>
      prop.type === "ObjectProperty" &&
      (prop.key?.name === "skip" || prop.key?.value === "skip") &&
      prop.value?.type === "BooleanLiteral" &&
      prop.value.value === true,
  );
}

function isStaticBool(arg, expected) {
  if (arg?.type === "BooleanLiteral") return arg.value === expected;
  if (
    arg?.type === "UnaryExpression" &&
    arg.operator === "!" &&
    arg.argument?.type === "BooleanLiteral"
  ) {
    return !arg.argument.value === expected;
  }
  return false;
}

function getRootTestIdent(node) {
  if (!node) return null;
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression") return getRootTestIdent(node.object);
  if (node.type === "CallExpression") return getRootTestIdent(node.callee);
  return null;
}

function checkTestSkipPatterns(node, context, line, findings) {
  if (!context.isTest) return;
  const objName = getRootTestIdent(node.callee.object);
  const propName = node.callee.property?.name;
  const isTestObj = ["test", "it", "describe"].includes(objName);
  const directSkip = isTestObj && ["only", "skip", "todo"].includes(propName);
  const condSkip =
    isTestObj &&
    ((propName === "skipIf" && isStaticBool(node.arguments?.[0], true)) ||
      (propName === "runIf" && isStaticBool(node.arguments?.[0], false)));
  if (directSkip || condSkip) {
    findings.push({
      rule: "no-focused-or-skipped-test",
      file: context.filePath,
      line,
      symbol: `${objName}.${propName}@L${line}`,
      message: `Remove committed ${objName}.${propName}() from tests.`,
    });
  }
}

function checkMemberCallPatterns(node, context, line, findings) {
  const objName = node.callee.object?.name;
  const propName = node.callee.property?.name;
  if (
    !context.isTest &&
    context.isAppSrc &&
    objName === "console" &&
    propName === "log"
  ) {
    findings.push({
      rule: "no-console-log",
      file: context.filePath,
      line,
      symbol: `console.log@L${line}`,
      message:
        "Avoid console.log in application source; use structured logging.",
    });
  }
  if (
    !context.isTest &&
    context.isQuillsRoute &&
    propName === "withQuillsSystemWorkspace"
  ) {
    findings.push({
      rule: "quills-system-workspace-in-route",
      file: context.filePath,
      line,
      symbol: `withQuillsSystemWorkspace@L${line}`,
      message:
        "Do not call withQuillsSystemWorkspace from request route handlers.",
    });
  }
  checkTestSkipPatterns(node, context, line, findings);
}

function checkCallPatterns(node, context, line, findings) {
  if (node.type !== "CallExpression") return;
  if (node.callee?.type === "Identifier") {
    const calleeName = node.callee.name;
    if (
      !context.isTest &&
      context.isQuillsRoute &&
      calleeName === "withQuillsSystemWorkspace"
    ) {
      findings.push({
        rule: "quills-system-workspace-in-route",
        file: context.filePath,
        line,
        symbol: `withQuillsSystemWorkspace@L${line}`,
        message:
          "Do not call withQuillsSystemWorkspace from request route handlers.",
      });
    }
    if (
      context.isTest &&
      (SKIP_OR_FOCUS_CALLEES.has(calleeName) ||
        (["test", "it", "describe"].includes(calleeName) &&
          hasSkipOption(node.arguments)))
    ) {
      findings.push({
        rule: "no-focused-or-skipped-test",
        file: context.filePath,
        line,
        symbol: `${calleeName}@L${line}`,
        message: `Remove committed focused or skipped test (${calleeName}) from tests.`,
      });
    }
  }
  if (node.callee?.type === "MemberExpression") {
    checkMemberCallPatterns(node, context, line, findings);
  }
}

function parseSourceAst(filePath, source, findings) {
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      allowReturnOutsideFunction: true,
      plugins: PARSE_PLUGINS,
      errorRecovery: true,
    });
  } catch (error) {
    findings.push({
      rule: "parse-error",
      file: filePath,
      line: error?.loc?.line ?? 1,
      symbol: "file",
      message: `Failed to parse file: ${error instanceof Error ? error.message : String(error)}`,
    });
    return null;
  }
  if (ast.errors?.length > 0) {
    const first = ast.errors[0];
    findings.push({
      rule: "parse-error",
      file: filePath,
      line: first?.loc?.line ?? 1,
      symbol: "file",
      message: `Syntax error in file: ${first?.message ?? "parse recovery triggered"}`,
    });
  }
  return ast;
}

export function scanSource(filePath, source, structural) {
  const findings = [];
  const context = buildContext(filePath, source);

  if (!context.isTest && context.lines.length > structural.maxFileLines) {
    findings.push({
      rule: "max-file-lines",
      file: filePath,
      line: 1,
      symbol: "file",
      message: `File has ${context.lines.length} lines (limit ${structural.maxFileLines}). Split into focused modules.`,
    });
  }

  const ast = parseSourceAst(filePath, source, findings);
  if (!ast) return findings;

  scanCommentSuppressions(ast, context, findings);

  const ancestors = [];
  function walk(node) {
    if (!isNode(node)) return;
    const line = node.loc?.start.line ?? 1;
    if (!context.isTest && isFunctionNode(node)) {
      const name = resolveFunctionName(node, ancestors);
      checkStructuralBudget(node, name, filePath, structural, findings);
    }
    checkRuntimeHygiene(node, context, line, findings);
    checkCallPatterns(node, context, line, findings);
    checkPrivilegedSqlLiteral(node, context, line, findings);
    checkApiQueryPatterns(node, ancestors, context, line, findings);
    ancestors.push(node);
    for (const child of childNodes(node)) walk(child);
    ancestors.pop();
  }

  walk(ast.program);
  return findings;
}
