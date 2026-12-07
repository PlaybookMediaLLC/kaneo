export const SCANNABLE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);

export const SCAN_ROOTS = [
  "apps/api/src",
  "apps/web/src",
  "packages",
  "scripts/guardrails",
  "scripts/verification",
  "tests",
];

export const IGNORED_SEGMENTS = new Set([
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

export const IGNORED_FILENAMES = new Set(["routeTree.gen.ts"]);

export function isScannableFile(relPath) {
  const normalized = relPath.replace(/\\/g, "/");
  if (!SCAN_ROOTS.some((prefix) => normalized.startsWith(`${prefix}/`))) {
    return false;
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => IGNORED_SEGMENTS.has(segment))) return false;
  if (IGNORED_FILENAMES.has(segments.at(-1))) return false;
  return [...SCANNABLE_EXTENSIONS].some((ext) => normalized.endsWith(ext));
}
