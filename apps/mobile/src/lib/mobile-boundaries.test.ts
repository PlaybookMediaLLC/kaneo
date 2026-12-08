import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const MOBILE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function collectTsFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, out);
    else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.test\.(ts|tsx)$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

describe("Mobile architecture boundaries (apps/mobile/AGENTS.md)", () => {
  it("never commits generated native ios/ or android/ directories", () => {
    expect(existsSync(join(MOBILE_ROOT, "ios"))).toBe(false);
    expect(existsSync(join(MOBILE_ROOT, "android"))).toBe(false);
  });

  it("keeps pure src/lib/ modules tested under Vitest free of react-native runtime imports", () => {
    const libDir = join(MOBILE_ROOT, "src/lib");
    const pureTestedFiles = collectTsFiles(libDir).filter((file) =>
      existsSync(file.replace(/\.tsx?$/, ".test.ts")),
    );
    expect(pureTestedFiles.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of pureTestedFiles) {
      const source = readFileSync(file, "utf8");
      if (/from\s+["']react-native["']/.test(source)) {
        violations.push(file.slice(MOBILE_ROOT.length + 1));
      }
    }
    expect(violations).toEqual([]);
  });

  it("never imports backend runtime code from apps/api", () => {
    const srcFiles = collectTsFiles(join(MOBILE_ROOT, "src"));
    const violations: string[] = [];
    for (const file of srcFiles) {
      const source = readFileSync(file, "utf8");
      if (
        /(?:from|import\()\s*["'](?:@kaneo\/api|\.\.\/\.\.\/api)/.test(source)
      ) {
        violations.push(file.slice(MOBILE_ROOT.length + 1));
      }
    }
    expect(violations).toEqual([]);
  });
});
