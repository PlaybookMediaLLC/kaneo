import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

// The honesty rule (REDESIGN_PLAN.md R0.1): every vignette names the code it depicts.
describe("vignettes", () => {
  const folder = path.resolve(__dirname, "../components/landing/vignettes");
  const root = path.resolve(__dirname, "../../..");
  const parts = new Set([
    "bubble.tsx",
    "callout.tsx",
    "initials.tsx",
    "registry.tsx",
    "surface.ts",
  ]);

  for (const file of readdirSync(folder).filter((name) => !parts.has(name))) {
    it(`${file} names an existing code path`, () => {
      const source = readFileSync(path.join(folder, file), "utf8");
      const code = source.match(/^\/\/ Code: (\S+)$/m)?.[1];
      expect(code, "missing `// Code:` header").toBeTruthy();
      expect(existsSync(path.join(root, code as string))).toBe(true);
    });
  }
});
