import path from "node:path";
import type { HmrContext, Plugin, ResolvedConfig } from "vite-plus";
import { describe, expect, it, vi } from "vite-plus/test";
import {
  FORK_STYLES_RELATIVE_IMPORT,
  forkStyles,
  injectForkStylesImport,
  isWebEntryCss,
  normalizePosixPath,
} from "./index";

type HookFn<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => R
  : T extends { handler: (...args: infer A) => infer R }
    ? (...args: A) => R
    : never;

function unwrapHook<T>(hook: T, name: string): HookFn<T> {
  if (typeof hook === "function") return hook as HookFn<T>;
  if (hook && typeof hook === "object" && "handler" in hook) {
    const candidate = (hook as { handler: unknown }).handler;
    if (typeof candidate === "function") return candidate as HookFn<T>;
  }
  throw new Error(`Expected plugin hook "${name}" to be callable`);
}

function initPlugin(root: string): Plugin {
  const plugin = forkStyles();
  const configResolved = unwrapHook(plugin.configResolved, "configResolved");
  configResolved.call(undefined as never, { root } as ResolvedConfig);
  return plugin;
}

describe("isWebEntryCss", () => {
  const webSrcDir = path.resolve("/repo/apps/web/src");

  it("matches apps/web/src/index.css with stylesheet queries", () => {
    const entryPath = path.resolve(webSrcDir, "index.css");
    expect(isWebEntryCss(entryPath, webSrcDir)).toBe(true);
    expect(isWebEntryCss(`${entryPath}?direct`, webSrcDir)).toBe(true);
    expect(isWebEntryCss(`${entryPath}?used&inline`, webSrcDir)).toBe(true);
  });

  it("excludes non-stylesheet asset queries (?raw, ?url, ?worker)", () => {
    const entryPath = path.resolve(webSrcDir, "index.css");
    expect(isWebEntryCss(`${entryPath}?raw`, webSrcDir)).toBe(false);
    expect(isWebEntryCss(`${entryPath}?url`, webSrcDir)).toBe(false);
    expect(isWebEntryCss(`${entryPath}?worker`, webSrcDir)).toBe(false);
    expect(isWebEntryCss(`${entryPath}?sharedworker`, webSrcDir)).toBe(false);
  });

  it("ignores fork partials, other CSS files, and TypeScript modules", () => {
    expect(
      isWebEntryCss(
        path.resolve(webSrcDir, "styles/fork/index.css"),
        webSrcDir,
      ),
    ).toBe(false);
    expect(
      isWebEntryCss(path.resolve(webSrcDir, "../public/legal.css"), webSrcDir),
    ).toBe(false);
    expect(isWebEntryCss(path.resolve(webSrcDir, "main.tsx"), webSrcDir)).toBe(
      false,
    );
  });

  it("handles Windows-style separators cleanly", () => {
    const entryWithBackslashes = path
      .resolve(webSrcDir, "index.css")
      .replaceAll("/", "\\");
    expect(isWebEntryCss(entryWithBackslashes, webSrcDir)).toBe(true);
  });
});

describe("injectForkStylesImport", () => {
  it("appends the fork stylesheet import after upstream CSS", () => {
    const result = injectForkStylesImport('@import "tailwindcss";\n');
    expect(result).toBe(
      `@import "tailwindcss";\n@import "${FORK_STYLES_RELATIVE_IMPORT}";\n`,
    );
  });

  it("inserts a separating newline when upstream CSS lacks a trailing newline", () => {
    const result = injectForkStylesImport(":root { --radius: 0.625rem; }");
    expect(result).toBe(
      `:root { --radius: 0.625rem; }\n@import "${FORK_STYLES_RELATIVE_IMPORT}";\n`,
    );
  });

  it("is idempotent when the import is already present", () => {
    const once = injectForkStylesImport('@import "tailwindcss";\n');
    expect(injectForkStylesImport(once)).toBe(once);

    const singleQuoted = `@import "tailwindcss";\n@import '${FORK_STYLES_RELATIVE_IMPORT}';\n`;
    expect(injectForkStylesImport(singleQuoted)).toBe(singleQuoted);
  });
});

describe("forkStyles plugin", () => {
  const webRoot = path.resolve(import.meta.dirname, "../..");

  it("registers as a pre-enforced plugin and transforms only index.css", () => {
    const plugin = initPlugin(webRoot);
    expect(plugin.name).toBe("fork-styles");
    expect(plugin.enforce).toBe("pre");

    const addWatchFile = vi.fn();
    const transform = unwrapHook(plugin.transform, "transform");
    const transformCtx = { addWatchFile } as unknown as ThisParameterType<
      typeof transform
    >;

    const ignored = transform.call(
      transformCtx,
      "body { color: red; }",
      path.resolve(webRoot, "src/styles/fork/tokens.css"),
    );
    expect(ignored).toBeNull();
    expect(addWatchFile).not.toHaveBeenCalled();

    const entryId = path.resolve(webRoot, "src/index.css");
    const transformed = transform.call(
      transformCtx,
      '@import "tailwindcss";\n',
      entryId,
    );
    expect(transformed).toEqual({
      code: `@import "tailwindcss";\n@import "${FORK_STYLES_RELATIVE_IMPORT}";\n`,
      map: null,
    });
    expect(addWatchFile).toHaveBeenCalledWith(
      path.resolve(webRoot, "src/styles/fork/index.css"),
    );
  });

  it("returns the POSIX-keyed index.css module on HMR updates to any fork CSS partial", () => {
    const plugin = initPlugin(webRoot);
    const handleHotUpdate = unwrapHook(
      plugin.handleHotUpdate,
      "handleHotUpdate",
    );

    const expectedEntryKey = normalizePosixPath(
      path.resolve(webRoot, "src/index.css"),
    );
    const entryModule = { id: expectedEntryKey };
    const getModulesByFile = vi.fn(() => new Set([entryModule]));
    const server = { moduleGraph: { getModulesByFile } };

    const result = handleHotUpdate.call(
      undefined as never,
      {
        file: path.resolve(webRoot, "src/styles/fork/tokens.css"),
        server,
      } as unknown as HmrContext,
    );

    expect(result).toEqual([entryModule]);
    expect(getModulesByFile).toHaveBeenCalledWith(expectedEntryKey);

    const unrelated = handleHotUpdate.call(
      undefined as never,
      {
        file: path.resolve(webRoot, "src/main.tsx"),
        server,
      } as unknown as HmrContext,
    );
    expect(unrelated).toBeUndefined();
  });
});
