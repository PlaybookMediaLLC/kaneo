import { parse } from "@babel/parser";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PARSE_PLUGINS = [
  "typescript",
  "jsx",
  "decorators-legacy",
  "importAttributes",
];
const SCANNABLE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);
const RESOLVE_SUFFIXES = [
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  "/index.ts",
  "/index.tsx",
  "/index.js",
  "/index.mjs",
];
const IGNORED_SEGMENTS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".cache",
  ".next",
  ".turbo",
  "generated",
  "vendor",
  "drizzle",
]);
const IGNORED_FILES = new Set(["routeTree.gen.ts"]);
const WORKSPACE_ALIASES = {
  "@kaneo/permissions": "packages/permissions/src",
  "@kaneo/libs": "packages/libs/src",
  "@kaneo/ids": "packages/ids/src",
  "@kaneo/importers": "packages/importers/src",
  "@kaneo/mcp": "packages/mcp/src",
  "@kaneo/email": "packages/email/src",
  "@kaneo/logger": "packages/logger/src",
  "@kaneo/branding": "packages/branding/src",
  "@kaneo/plugin-sdk": "packages/plugin-sdk/src",
  "@kaneo/plugin-loader": "packages/plugin-loader/src",
  "@quills/widget": "packages/widget/src",
  "@quills/ai": "packages/quills-ai/src",
};
const FIXED_SCAN_ROOTS = [
  "apps/api/src",
  "apps/web/src",
  "scripts/guardrails",
  "scripts/verification",
];

export function normalizeRelPath(filePath) {
  return String(filePath).replace(/\\/g, "/").replace(/^\.\//, "");
}

function collectScanRoots(rootDir) {
  const roots = FIXED_SCAN_ROOTS.filter((rel) =>
    existsSync(join(rootDir, rel)),
  );
  const packagesDir = join(rootDir, "packages");
  if (existsSync(packagesDir)) {
    for (const entry of readdirSync(packagesDir).sort()) {
      const candidate = `packages/${entry}/src`;
      if (existsSync(join(rootDir, candidate))) roots.push(candidate);
    }
  }
  return roots.sort();
}

function walkSourceFiles(rootDir, relDir, out) {
  for (const name of readdirSync(join(rootDir, relDir)).sort()) {
    if (IGNORED_SEGMENTS.has(name) || IGNORED_FILES.has(name)) continue;
    const relPath = relDir ? `${relDir}/${name}` : name;
    const stats = statSync(join(rootDir, relPath));
    if (stats.isDirectory()) {
      walkSourceFiles(rootDir, relPath, out);
    } else if (
      stats.isFile() &&
      [...SCANNABLE_EXTENSIONS].some((ext) => name.endsWith(ext))
    ) {
      out.push(relPath);
    }
  }
}

function getDynamicImportLiteral(node) {
  if (
    node.type === "ImportExpression" &&
    node.source?.type === "StringLiteral"
  ) {
    return node.source.value;
  }
  if (
    node.type === "CallExpression" &&
    node.callee?.type === "Import" &&
    node.arguments?.[0]?.type === "StringLiteral"
  ) {
    return node.arguments[0].value;
  }
  return null;
}

function pushChildAstNodes(node, stack) {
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
        if (item && typeof item.type === "string") stack.push(item);
      }
    } else if (value && typeof value.type === "string") {
      stack.push(value);
    }
  }
}

export function extractImportSpecifiers(source) {
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      allowReturnOutsideFunction: true,
      plugins: PARSE_PLUGINS,
      errorRecovery: true,
    });
  } catch {
    // Unparseable files are skipped during static dependency extraction.
    return [];
  }

  const specifiers = [];
  const stack = [ast.program];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node.type !== "string") continue;
    const isStaticDecl =
      node.type === "ImportDeclaration" ||
      node.type === "ExportNamedDeclaration" ||
      node.type === "ExportAllDeclaration";
    if (isStaticDecl && node.source?.type === "StringLiteral") {
      specifiers.push(node.source.value);
    }
    const dynamicTarget = getDynamicImportLiteral(node);
    if (dynamicTarget) specifiers.push(dynamicTarget);
    pushChildAstNodes(node, stack);
  }
  return specifiers;
}

function tryResolveCandidate(baseRel, fileSet) {
  const normalized = normalizeRelPath(posix.normalize(baseRel));
  if (fileSet.has(normalized)) return normalized;
  if (normalized.endsWith(".js") || normalized.endsWith(".mjs")) {
    const stem = normalized.replace(/\.(?:m?js)$/, "");
    for (const ext of [".ts", ".tsx", ".js", ".mjs"]) {
      if (fileSet.has(`${stem}${ext}`)) return `${stem}${ext}`;
    }
  }
  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = `${normalized}${suffix}`;
    if (fileSet.has(candidate)) return candidate;
  }
  return null;
}

function resolveWorkspaceAlias(specifier, fileSet) {
  for (const [alias, targetRoot] of Object.entries(WORKSPACE_ALIASES)) {
    if (specifier === alias) return tryResolveCandidate(targetRoot, fileSet);
    if (specifier.startsWith(`${alias}/`)) {
      return tryResolveCandidate(
        `${targetRoot}/${specifier.slice(alias.length + 1)}`,
        fileSet,
      );
    }
  }
  return null;
}

function resolveImportTarget(fromRel, specifier, fileSet) {
  if (specifier.startsWith(".")) {
    const baseDir = dirname(fromRel).replace(/\\/g, "/");
    return tryResolveCandidate(posix.join(baseDir, specifier), fileSet);
  }
  if (specifier.startsWith("@/") && fromRel.startsWith("apps/web/src/")) {
    return tryResolveCandidate(`apps/web/src/${specifier.slice(2)}`, fileSet);
  }
  return resolveWorkspaceAlias(specifier, fileSet);
}

export function buildDependencyGraph(rootDir) {
  const files = [];
  for (const relRoot of collectScanRoots(rootDir)) {
    walkSourceFiles(rootDir, relRoot, files);
  }
  files.sort();
  const fileSet = new Set(files);
  const forward = new Map(files.map((f) => [f, new Set()]));
  const reverse = new Map(files.map((f) => [f, new Set()]));

  let edgesCount = 0;
  for (const file of files) {
    const source = readFileSync(join(rootDir, file), "utf8");
    const deps = forward.get(file);
    for (const specifier of extractImportSpecifiers(source)) {
      const target = resolveImportTarget(file, specifier, fileSet);
      if (!target || target === file || deps.has(target)) continue;
      deps.add(target);
      reverse.get(target).add(file);
      edgesCount += 1;
    }
  }
  return { forward, reverse, edgesCount, nodesCount: files.length };
}

export function getTransitiveDependents(graph, seedFiles) {
  const dependents = new Set();
  const visited = new Set();
  const queue = [];
  for (const raw of seedFiles) {
    const normalized = normalizeRelPath(raw);
    if (!visited.has(normalized)) {
      visited.add(normalized);
      queue.push(normalized);
    }
  }
  for (let i = 0; i < queue.length; i += 1) {
    const rev = graph.reverse.get(queue[i]);
    if (!rev) continue;
    for (const dependent of rev) {
      dependents.add(dependent);
      if (!visited.has(dependent)) {
        visited.add(dependent);
        queue.push(dependent);
      }
    }
  }
  return dependents;
}

function mapToSortedObject(graphMap) {
  const result = {};
  for (const key of [...graphMap.keys()].sort()) {
    result[key] = [...graphMap.get(key)].sort();
  }
  return result;
}

function runCli() {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf("--root");
  const rootDir =
    rootIdx >= 0 && args[rootIdx + 1]
      ? resolve(args[rootIdx + 1])
      : resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const graph = buildDependencyGraph(rootDir);
  if (args.includes("--json")) {
    const payload = {
      nodesCount: graph.nodesCount,
      edgesCount: graph.edgesCount,
      forward: mapToSortedObject(graph.forward),
      reverse: mapToSortedObject(graph.reverse),
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    `Dependency graph built: ${graph.nodesCount} nodes, ${graph.edgesCount} edges.\n`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runCli();
}
