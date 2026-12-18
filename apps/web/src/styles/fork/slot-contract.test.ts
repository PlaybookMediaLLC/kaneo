import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

const WEB_SRC_DIR = path.resolve(import.meta.dirname, "../..");
const FORK_STYLES_DIR = import.meta.dirname;
const UI_COMPONENTS_DIR = path.resolve(WEB_SRC_DIR, "components/ui");
const UPSTREAM_INDEX_CSS = path.resolve(WEB_SRC_DIR, "index.css");

const FORK_DEFINED_TOKEN_PREFIXES = ["--fork-"];
const FORK_DEFINED_TOKENS = new Set(["--ease-drawer"]);

function collectFiles(dir: string, extension: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extension));
    } else if (entry.name.endsWith(extension)) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function collectDeclaredSlots(): Set<string> {
  const slots = new Set<string>();
  const slotPattern = /["']?data-slot["']?\s*[:=]\s*["']([^"']+)["']/g;
  for (const file of collectFiles(UI_COMPONENTS_DIR, ".tsx")) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(slotPattern)) {
      if (match[1]) slots.add(match[1]);
    }
  }
  return slots;
}

function collectReferencedSlots(): Map<string, string[]> {
  const referenced = new Map<string, string[]>();
  const slotSelectorPattern = /\[data-slot="([^"]+)"\]/g;
  for (const file of collectFiles(FORK_STYLES_DIR, ".css")) {
    const css = stripCssComments(readFileSync(file, "utf8"));
    const relativeName = path.basename(file);
    for (const match of css.matchAll(slotSelectorPattern)) {
      const slot = match[1];
      if (!slot) continue;
      const files = referenced.get(slot) ?? [];
      if (!files.includes(relativeName)) files.push(relativeName);
      referenced.set(slot, files);
    }
  }
  return referenced;
}

function collectCustomPropertyDeclarations(css: string): Set<string> {
  const props = new Set<string>();
  const cleaned = stripCssComments(css);
  const propPattern = /^\s*(--[a-z0-9-]+)\s*:/gm;
  for (const match of cleaned.matchAll(propPattern)) {
    if (match[1]) props.add(match[1]);
  }
  return props;
}

describe("fork CSS upstream contract", () => {
  it("targets only data-slot hooks that still exist in apps/web/src/components/ui", () => {
    const declaredSlots = collectDeclaredSlots();
    const referencedSlots = collectReferencedSlots();
    expect(referencedSlots.size).toBeGreaterThan(0);

    const missing: string[] = [];
    for (const [slot, files] of referencedSlots.entries()) {
      if (!declaredSlots.has(slot)) {
        missing.push(`${slot} (referenced in ${files.join(", ")})`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("overrides only CSS custom properties defined in upstream index.css (excluding fork-owned tokens)", () => {
    const upstreamTokens = collectCustomPropertyDeclarations(
      readFileSync(UPSTREAM_INDEX_CSS, "utf8"),
    );
    const forkTokenOverrides = collectCustomPropertyDeclarations(
      readFileSync(path.join(FORK_STYLES_DIR, "tokens.css"), "utf8"),
    );

    const unknown: string[] = [];
    for (const token of forkTokenOverrides) {
      const isForkOwned =
        FORK_DEFINED_TOKENS.has(token) ||
        FORK_DEFINED_TOKEN_PREFIXES.some((prefix) => token.startsWith(prefix));
      if (!isForkOwned && !upstreamTokens.has(token)) {
        unknown.push(token);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("keeps !important out of fork token and surface rules so portal themes and cascade stay clean", () => {
    for (const fileName of ["tokens.css", "base.css", "surfaces.css"]) {
      const css = stripCssComments(
        readFileSync(path.join(FORK_STYLES_DIR, fileName), "utf8"),
      );
      expect(css, `${fileName} must not use !important`).not.toContain(
        "!important",
      );
    }
  });
});
