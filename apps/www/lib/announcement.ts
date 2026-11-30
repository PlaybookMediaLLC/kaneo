import { readFileSync } from "node:fs";
import path from "node:path";

// Build-time read of the newest release heading, e.g.
// "## [2.22.0](https://github.com/usekaneo/kaneo/compare/v2.21.0...v2.22.0) (2026-08-21)".
export function latestRelease(changelog = readChangelog()) {
  const match = changelog.match(
    /^## \[([^\]]+)\]\(([^)]+)\) \((\d{4}-\d{2}-\d{2})\)/m,
  );
  if (!match) return null;
  const [, version, href, date] = match;
  return { version, href, date };
}

function readChangelog() {
  try {
    return readFileSync(path.join(process.cwd(), "../../CHANGELOG.md"), "utf8");
  } catch {
    return "";
  }
}
