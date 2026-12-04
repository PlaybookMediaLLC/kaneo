import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CACHE_SCHEMA_VERSION = 3;

let cachedPicomatch = null;
const compiledGlobCache = new Map();

function resolveFromRootOrRepo(rootDir, specifier) {
  try {
    return createRequire(join(rootDir, "package.json")).resolve(specifier);
  } catch {
    return createRequire(import.meta.url).resolve(specifier);
  }
}

function getPicomatch(rootDir = null) {
  if (cachedPicomatch) return cachedPicomatch;
  const vitePlusPkgPath = rootDir
    ? resolveFromRootOrRepo(rootDir, "vite-plus/package.json")
    : createRequire(import.meta.url).resolve("vite-plus/package.json");
  const vpRequire = createRequire(vitePlusPkgPath);
  const loaded = vpRequire("picomatch");
  cachedPicomatch = loaded?.default ?? loaded;
  return cachedPicomatch;
}

function compileGlob(pattern) {
  let matcher = compiledGlobCache.get(pattern);
  if (!matcher) {
    const picomatch = getPicomatch();
    matcher = picomatch(pattern, { dot: true });
    compiledGlobCache.set(pattern, matcher);
  }
  return matcher;
}

function atomicWriteFile(filePath, content) {
  const suffix = `${process.pid}.${randomBytes(6).toString("hex")}`;
  const tmpPath = `${filePath}.tmp.${suffix}`;
  try {
    writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
    renameSync(tmpPath, filePath);
  } catch (error) {
    rmSync(tmpPath, { force: true });
    throw error;
  }
}

export function resolveVitePlusTools(rootDir) {
  const vitePlusPkgPath = resolveFromRootOrRepo(
    rootDir,
    "vite-plus/package.json",
  );
  const vitePlusPkg = JSON.parse(readFileSync(vitePlusPkgPath, "utf8"));
  const vpRequire = createRequire(vitePlusPkgPath);

  const oxfmtMainPath = vpRequire.resolve("oxfmt");
  const oxlintPkgPath = vpRequire.resolve("oxlint/package.json");
  const oxlintBinPath = join(dirname(oxlintPkgPath), "bin", "oxlint");
  const oxlintPluginPath = resolveFromRootOrRepo(
    rootDir,
    "vite-plus/oxlint-plugin",
  );

  // Warm picomatch resolver using this rootDir if not loaded yet.
  getPicomatch(rootDir);

  return {
    vitePlusVersion: vitePlusPkg.version ?? "unknown",
    oxfmtMainPath,
    oxlintBinPath,
    oxlintPluginPath,
  };
}

function canonicalizeRoot(rootDir) {
  const resolved = resolve(rootDir);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function buildCacheKey(rootDir, viteConfigSource, tools) {
  return createHash("sha256")
    .update(String(CACHE_SCHEMA_VERSION))
    .update("\0")
    .update(canonicalizeRoot(rootDir))
    .update("\0")
    .update(tools.vitePlusVersion)
    .update("\0")
    .update(tools.oxlintPluginPath)
    .update("\0")
    .update(viteConfigSource)
    .digest("hex");
}

function rewriteJsPlugins(lintConfig, oxlintPluginPath) {
  if (!lintConfig || typeof lintConfig !== "object") return {};
  const next = { ...lintConfig };
  if (Array.isArray(lintConfig.jsPlugins)) {
    next.jsPlugins = lintConfig.jsPlugins.map((entry) => {
      if (
        entry &&
        typeof entry === "object" &&
        entry.specifier === "vite-plus/oxlint-plugin"
      ) {
        return { ...entry, specifier: oxlintPluginPath };
      }
      if (entry === "vite-plus/oxlint-plugin") {
        return oxlintPluginPath;
      }
      return entry;
    });
  }
  return next;
}

function anchorOverrideGlob(rootDir, pattern) {
  if (typeof pattern !== "string") return pattern;
  if (
    pattern.startsWith("**/") ||
    pattern.startsWith("/") ||
    pattern.startsWith("!")
  ) {
    return pattern;
  }
  return join(canonicalizeRoot(rootDir), pattern).replace(/\\/g, "/");
}

function anchorLintOverrides(rootDir, lintConfig) {
  if (!Array.isArray(lintConfig.overrides)) return lintConfig;
  return {
    ...lintConfig,
    overrides: lintConfig.overrides.map((override) => {
      if (!override || !Array.isArray(override.files)) return override;
      return {
        ...override,
        files: override.files.map((glob) => anchorOverrideGlob(rootDir, glob)),
      };
    }),
  };
}

function tryReadCachedConfig(metaPath, oxlintConfigPath, expectedKey) {
  if (!existsSync(metaPath) || !existsSync(oxlintConfigPath)) return null;
  try {
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    if (meta.key !== expectedKey) return null;
    // Validate the cached oxlintrc JSON so a corrupted file self-heals.
    JSON.parse(readFileSync(oxlintConfigPath, "utf8"));
    return {
      cacheHit: true,
      fmtConfig: meta.fmtConfig ?? {},
      lintConfig: meta.lintConfig ?? {},
      lintIgnorePatterns: meta.lintIgnorePatterns ?? [],
      oxlintConfigPath,
    };
  } catch {
    // Corrupted cache entry; fall through and regenerate cleanly.
    return null;
  }
}

export async function loadCachedViteConfig(rootDir, tools) {
  const viteConfigPath = join(rootDir, "vite.config.ts");
  const viteConfigSource = readFileSync(viteConfigPath, "utf8");
  const key = buildCacheKey(rootDir, viteConfigSource, tools);

  const cacheDir = join(rootDir, ".cache", "pre-commit");
  const metaPath = join(cacheDir, "config-cache.json");
  const oxlintConfigPath = join(cacheDir, `oxlintrc-${key.slice(0, 16)}.json`);

  const cached = tryReadCachedConfig(metaPath, oxlintConfigPath, key);
  if (cached) return cached;

  const moduleUrl = `${pathToFileURL(viteConfigPath).href}?cache=${key.slice(0, 12)}`;
  const loaded = await import(moduleUrl);
  const rawExport = loaded.default ?? {};
  const resolved =
    typeof rawExport === "function"
      ? await rawExport({ command: "serve", mode: "development" })
      : rawExport;

  const fmtConfig = resolved?.fmt ?? {};
  const lintConfig = rewriteJsPlugins(
    resolved?.lint ?? {},
    tools.oxlintPluginPath,
  );
  const anchoredLintConfig = anchorLintOverrides(rootDir, lintConfig);
  const lintIgnorePatterns = Array.isArray(lintConfig.ignorePatterns)
    ? lintConfig.ignorePatterns
    : [];

  mkdirSync(cacheDir, { recursive: true });
  atomicWriteFile(
    oxlintConfigPath,
    `${JSON.stringify(anchoredLintConfig, null, 2)}\n`,
  );
  atomicWriteFile(
    metaPath,
    `${JSON.stringify({ key, fmtConfig, lintConfig, lintIgnorePatterns }, null, 2)}\n`,
  );

  return {
    cacheHit: false,
    fmtConfig,
    lintConfig,
    lintIgnorePatterns,
    oxlintConfigPath,
  };
}

export function matchesAnyGlob(relPath, patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) return false;
  const normalized = relPath.replace(/\\/g, "/");
  return patterns.some((pattern) => compileGlob(pattern)(normalized));
}

export function resolveFmtOptions(relPath, fmtConfig) {
  const {
    ignorePatterns: _ignored,
    overrides,
    ...baseOptions
  } = fmtConfig ?? {};
  const resolved = { ...baseOptions };
  if (!Array.isArray(overrides)) return resolved;

  const normalized = relPath.replace(/\\/g, "/");
  for (const override of overrides) {
    if (!override || !Array.isArray(override.files)) continue;
    const matched = matchesAnyGlob(normalized, override.files);
    const excluded =
      Array.isArray(override.excludeFiles) &&
      matchesAnyGlob(normalized, override.excludeFiles);
    if (matched && !excluded && override.options) {
      Object.assign(resolved, override.options);
    }
  }
  return resolved;
}
