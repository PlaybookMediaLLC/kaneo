import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "@babel/parser";

const PARSE_PLUGINS = [
  "typescript",
  "jsx",
  "decorators-legacy",
  "importAttributes",
];

function extractRouteArg(arg0) {
  if (arg0.type === "StringLiteral") return arg0.value;
  if (arg0.type === "TemplateLiteral" && arg0.expressions.length === 0) {
    return arg0.quasis[0]?.value?.cooked ?? "<dynamic>";
  }
  return "<dynamic-route>";
}

function matchMountedRoute(node, includePathProps) {
  if (
    node.type === "CallExpression" &&
    node.callee?.object?.name === "api" &&
    node.callee?.property?.name === "route" &&
    node.arguments?.length >= 1
  ) {
    return extractRouteArg(node.arguments[0]);
  }
  if (!includePathProps || node.type !== "ObjectProperty") return null;
  const keyName = node.key?.name ?? node.key?.value;
  if (
    keyName === "path" &&
    node.value?.type === "StringLiteral" &&
    node.value.value.startsWith("/")
  ) {
    return node.value.value;
  }
  return null;
}

function pushAstChildren(node, stack) {
  for (const [key, val] of Object.entries(node)) {
    if (key === "loc" || key === "start" || key === "end" || key === "comments")
      continue;
    if (Array.isArray(val)) {
      for (const item of val)
        if (item && typeof item.type === "string") stack.push(item);
    } else if (val && typeof val.type === "string") stack.push(val);
  }
}

export function extractMountedRoutes(source, includePathProps) {
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      plugins: PARSE_PLUGINS,
      errorRecovery: true,
    });
  } catch {
    // Unparseable route source handled by compiler/guardrails.
    return [];
  }
  const routes = [];
  const stack = [ast.program];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node.type !== "string") continue;
    const matched = matchMountedRoute(node, includePathProps);
    if (matched) routes.push(matched);
    pushAstChildren(node, stack);
  }
  return routes;
}

export function checkUnregisteredRoutes(ctx, goldenPaths) {
  const prefixes = goldenPaths.flatMap((gp) => gp.routePrefixes ?? []);
  const sources = [
    {
      relPath: "apps/api/src/authenticated-routes.ts",
      includePathProps: false,
    },
    { relPath: "apps/api/src/public-routes.ts", includePathProps: true },
  ];
  let mountedCount = 0;
  for (const { relPath, includePathProps } of sources) {
    const fullPath = join(ctx.rootDir, relPath);
    if (!existsSync(fullPath)) continue;
    const routes = extractMountedRoutes(
      readFileSync(fullPath, "utf8"),
      includePathProps,
    );
    mountedCount += routes.length;
    for (const routePath of routes) {
      if (
        !prefixes.some((p) => routePath === p || routePath.startsWith(`${p}/`))
      ) {
        ctx.violations.push({
          registry: "verification/golden-paths.json",
          id: routePath,
          rule: "unregistered-critical-route",
          message: `Mounted API route "${routePath}" in "${relPath}" is not covered by any golden path routePrefixes.`,
          remediation: `Register "${routePath}" (or its top-level prefix) in routePrefixes in verification/golden-paths.json.`,
        });
      }
    }
  }
  return { mountedCount, registeredPrefixes: prefixes.length };
}
