import { describe, expect, it } from "vite-plus/test";
import { latestRelease } from "./announcement";

describe("latestRelease", () => {
  it("reads the first release heading, skipping unreleased notes", () => {
    const changelog = `### Features\n\n- something\n\n## [2.22.0](https://example.com/compare/v2.21.0...v2.22.0) (2026-08-21)\n\n## [2.21.0](https://example.com/x) (2026-08-01)`;
    expect(latestRelease(changelog)).toEqual({
      version: "2.22.0",
      href: "https://example.com/compare/v2.21.0...v2.22.0",
      date: "2026-08-21",
    });
  });

  it("returns null when there is no release", () => {
    expect(latestRelease("### Features\n- nothing yet")).toBeNull();
  });
});
