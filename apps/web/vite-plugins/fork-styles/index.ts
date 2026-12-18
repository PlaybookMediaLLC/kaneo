import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite-plus";

export const FORK_STYLES_RELATIVE_IMPORT = "./styles/fork/index.css";

const NON_STYLESHEET_QUERY = /(?:^|&)(?:raw|url|worker|sharedworker)(?:=|&|$)/;

export function normalizePosixPath(filePath: string): string {
  return filePath.split("?")[0]?.replaceAll("\\", "/") ?? "";
}

export function isWebEntryCss(id: string, webSrcDir: string): boolean {
  const [pathname = "", query = ""] = id.split("?", 2);
  if (query && NON_STYLESHEET_QUERY.test(query)) return false;
  const normalizedId = pathname.replaceAll("\\", "/");
  const entryCss = normalizePosixPath(path.resolve(webSrcDir, "index.css"));
  return normalizedId === entryCss;
}

/**
 * Appends an `@import` to the end of `apps/web/src/index.css`.
 * Relies on `forkStyles()` running with `enforce: "pre"` BEFORE `@tailwindcss/vite`,
 * which inlines `@import` directives at any AST position before LightningCSS runs.
 */
export function injectForkStylesImport(
  source: string,
  importSpecifier = FORK_STYLES_RELATIVE_IMPORT,
): string {
  const doubleQuoted = `@import "${importSpecifier}";`;
  const singleQuoted = `@import '${importSpecifier}';`;
  if (source.includes(doubleQuoted) || source.includes(singleQuoted)) {
    return source;
  }
  const separator = source.endsWith("\n") ? "" : "\n";
  return `${source}${separator}${doubleQuoted}\n`;
}

function listForkCssFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listForkCssFiles(fullPath));
    } else if (entry.name.endsWith(".css")) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

export function forkStyles(): Plugin {
  let webSrcDir = "";
  let forkStylesDir = "";

  return {
    name: "fork-styles",
    enforce: "pre",
    configResolved(config) {
      webSrcDir = path.resolve(config.root, "src");
      forkStylesDir = path.resolve(webSrcDir, "styles/fork");
    },
    transform(source, id) {
      if (!webSrcDir || !isWebEntryCss(id, webSrcDir)) return null;
      for (const cssFile of listForkCssFiles(forkStylesDir)) {
        this.addWatchFile(cssFile);
      }
      return {
        code: injectForkStylesImport(source),
        map: null,
      };
    },
    handleHotUpdate(ctx) {
      if (!forkStylesDir) return;
      const changed = normalizePosixPath(ctx.file);
      const dirPrefix = `${normalizePosixPath(forkStylesDir)}/`;
      if (!changed.startsWith(dirPrefix) || !changed.endsWith(".css")) return;

      const entryCss = normalizePosixPath(path.resolve(webSrcDir, "index.css"));
      const entryModules = ctx.server.moduleGraph.getModulesByFile(entryCss);
      if (!entryModules || entryModules.size === 0) return;
      return [...entryModules];
    },
  };
}
