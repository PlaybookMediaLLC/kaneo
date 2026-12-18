import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "tsup";

const BANNER =
  "/*! @quills/widget | Based on @quackback/widget (c) 2026 Quackback Ltd & Phosphor Icons (c) 2023 | MIT License */";

const USE_CLIENT_FILES = [
  "dist/react/index.js",
  "dist/react/index.cjs",
  "dist/next/index.js",
  "dist/next/index.cjs",
  "dist/ui/index.js",
  "dist/ui/index.cjs",
];

function prependUseClient(): void {
  for (const file of USE_CLIENT_FILES) {
    const content = readFileSync(file, "utf8");
    if (!content.startsWith('"use client";')) {
      writeFileSync(file, `"use client";\n${content}`, "utf8");
    }
  }
}

export default defineConfig([
  // Client & framework adapters — ESM + CJS + declarations.
  // All entries share chunks, including the Quills singleton across React, Next, Vue, Svelte,
  // Solid, Web Components, Tauri, and Electron.
  {
    entry: {
      index: "src/index.ts",
      "react/index": "src/react/index.ts",
      "next/index": "src/next/index.tsx",
      "ui/index": "src/ui/index.ts",
      "element/index": "src/element/index.ts",
      "vue/index": "src/vue/index.ts",
      "svelte/index": "src/svelte/index.ts",
      "solid/index": "src/solid/index.ts",
      "tauri/index": "src/tauri/index.ts",
      "electron/index": "src/electron/index.ts",
      version: "src/version.ts",
    },
    format: ["esm", "cjs"],
    splitting: true,
    // Declarations come from `tsc --emitDeclarationOnly` (TypeScript 7).
    // tsup's dts worker still imports the old compiler API (`ts.sys`).
    dts: false,
    sourcemap: true,
    target: "es2020",
    clean: true,
    env: { QUILLS_BROWSER_IIFE: "false" },
    external: ["react", "react/jsx-runtime"],
    onSuccess: async () => {
      prependUseClient();
    },
  },
  // Pure server & build-tool entries (no DOM, no React, no "use client").
  {
    entry: {
      "server/index": "src/server/index.ts",
      "next/server": "src/next/server.ts",
      "vite/index": "src/vite/index.ts",
    },
    format: ["esm", "cjs"],
    splitting: true,
    dts: false,
    sourcemap: true,
    target: "es2020",
    clean: false,
  },
  // Browser IIFE facade — served verbatim by /api/quills-public/{workspace}/widget/sdk.js (#316).
  // Zero runtime dependencies bundled: html-to-image loads on demand from capture.js.
  {
    entry: { browser: "src/browser-queue.ts" },
    format: ["iife"],
    globalName: "QuillsBundle",
    env: { QUILLS_BROWSER_IIFE: "true" },
    esbuildPlugins: [
      {
        name: "strip-html-to-image",
        setup(build) {
          build.onResolve({ filter: /^html-to-image$/ }, () => ({
            path: "html-to-image",
            namespace: "quills-lazy-capture",
          }));
          build.onLoad(
            { filter: /.*/, namespace: "quills-lazy-capture" },
            () => ({
              contents: "export const toCanvas = undefined;",
              loader: "js",
            }),
          );
        },
      },
    ],
    // Keep the host facade within the published 15 KiB gzip budget.
    minify: "terser",
    terserOptions: {
      ecma: 2022,
      compress: { passes: 4, unsafe_arrows: true },
      // Private panel, launcher, bridge and validator handles only. Public commands,
      // iframe payloads, options and DOM properties retain their wire names.
      mangle: {
        properties: {
          builtins: true,
          regex:
            /^(?:set(?:Open|Colors|Unread|Greeting|Label|Icon|Placement|Hidden|Expanded|Locale)|announce|reveal|markReady|onIntent|onBackdropClick|onMessage|dispose|receive|cancel|showCloseButton|getIframe|newUpdate|dispatch|safeParse|el|iframe|onClick|widgetUrl|show|hide|dismiss|visitor|timer|send|start|foregroundColor|badge|card|on|off|emit|destroy)$/,
        },
      },
      format: { ascii_only: true, comments: /^!/ },
    },
    esbuildOptions: (options) => {
      options.minifySyntax = true;
    },
    banner: { js: BANNER },
    sourcemap: false,
    target: "es2022",
    outExtension: () => ({ js: ".js" }),
  },
  // On-demand screenshot capture chunk — loaded only when the visitor clicks "Capture screenshot" (#316).
  {
    entry: { capture: "src/core/capture-chunk.ts" },
    format: ["iife"],
    env: { QUILLS_BROWSER_IIFE: "false" },
    noExternal: [/^html-to-image$/],
    minify: true,
    banner: { js: BANNER },
    sourcemap: false,
    target: "es2022",
    outExtension: () => ({ js: ".js" }),
  },
  // The iframe page — served with host.css by /api/quills-public/{workspace}/widget.
  // Font is emitted as an external immutable asset (dist/fonts/inter-latin.woff2) instead of
  // base64-inlined into host.css (#316).
  {
    entry: { host: "src/adapter/host.tsx" },
    format: ["iife"],
    platform: "browser",
    noExternal: [/./],
    env: { NODE_ENV: "production" },
    minify: true,
    esbuildOptions: (options) => {
      options.charset = "utf8";
      options.external = [...(options.external ?? []), "*.woff2"];
    },
    banner: { js: BANNER },
    sourcemap: false,
    target: "es2020",
    outExtension: () => ({ js: ".js" }),
    onSuccess: async () => {
      mkdirSync("dist/fonts", { recursive: true });
      copyFileSync(
        "src/ui/fonts/inter-latin.woff2",
        "dist/fonts/inter-latin.woff2",
      );
    },
  },
]);
