import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { checkConformance } from "../../../../scripts/quills-web/lib/rules/check.mjs";

describe("Quills web conformance", () => {
  // checkConformance spawns a full `vp lint` pass over every Quills web file,
  // which takes 23-32 s on a busy CI runner.
  it("passes the same rules as the CLI", async () => {
    const root = resolve(import.meta.dirname, "../../../..");
    expect(await checkConformance(root)).toEqual([]);
  }, 90_000);
});
