#!/usr/bin/env node
/**
 * Expand-only migration linter (#303).
 *
 * Ensures new SQL migrations in `apps/api/drizzle/` and `apps/api/drizzle/quills/`
 * do not drop/rename tables or columns or narrow column types in the same release,
 * preserving rollback compatibility to the previous app image.
 *
 * Explicit contract-phase migrations (one release after code stops reading a column)
 * must include the marker comment `-- expand-contract: allow-contract`.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { stripSqlComments } from "../guardrails/sql-strip.mjs";

const DESTRUCTIVE_PATTERNS = [
  { name: "DROP TABLE", regex: /\bDROP\s+TABLE\b/i },
  {
    name: "DROP COLUMN",
    regex:
      /\bALTER\s+TABLE\b[^;]*\bDROP\s+(?:COLUMN\b|(?!CONSTRAINT\b|INDEX\b|POLICY\b|TRIGGER\b|RULE\b|DEFAULT\b|NOT\b|IDENTITY\b|EXPRESSION\b)(?:IF\s+EXISTS\s+)?["a-z_])/i,
  },
  { name: "TRUNCATE", regex: /\bTRUNCATE\s+(?:TABLE\s+)?["a-z_]/i },
  {
    name: "ALTER COLUMN TYPE",
    regex:
      /\bALTER\s+TABLE\b[^;]*\bALTER\s+(?:COLUMN\s+)?(?:"[^"]+"|[a-z_][\w$]*)\s+(?:SET\s+DATA\s+)?TYPE\b/i,
  },
  {
    name: "ALTER COLUMN SET NOT NULL",
    regex:
      /\bALTER\s+TABLE\b[^;]*\bALTER\s+(?:COLUMN\s+)?(?:"[^"]+"|[a-z_][\w$]*)\s+SET\s+NOT\s+NULL\b/i,
  },
  {
    name: "RENAME COLUMN",
    regex:
      /\bALTER\s+TABLE\b[^;]*\bRENAME\s+(?:COLUMN\s+)?(?:"[^"]+"|[a-z_][\w$]*)\s+TO\b/i,
  },
  { name: "RENAME TO", regex: /\bALTER\s+TABLE\b[^;]*\bRENAME\s+TO\b/i },
];

const UNSAFE_NOT_NULL_ADD_RE =
  /\bADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(?!CONSTRAINT\b|PRIMARY\b|FOREIGN\b|UNIQUE\b|CHECK\b)(?:"[^"]+"|[a-z_][\w$]*)[^;,]*\bNOT\s+NULL\b[^;,]*/gi;

function findUnsafeNotNullAdds(stripped) {
  const hits = [];
  for (const stmt of stripped.split(";")) {
    if (!/\bALTER\s+TABLE\b/i.test(stmt)) continue;
    for (const match of stmt.matchAll(UNSAFE_NOT_NULL_ADD_RE)) {
      if (!/\bDEFAULT\b/i.test(match[0])) {
        hits.push(match[0].trim());
      }
    }
  }
  return hits;
}

export function checkExpandOnlySql(sql, filePath) {
  const allowContract = sql.includes("-- expand-contract: allow-contract");
  const stripped = stripSqlComments(sql);
  const violations = [];
  if (!allowContract) {
    for (const { name, regex } of DESTRUCTIVE_PATTERNS) {
      if (regex.test(stripped)) {
        violations.push(
          `${filePath}: destructive SQL (${name}) violates expand-only rollback safety. Add "-- expand-contract: allow-contract" only for a delayed contract release.`,
        );
      }
    }
  }
  for (const clause of findUnsafeNotNullAdds(stripped)) {
    violations.push(
      `${filePath}: unsafe ADD COLUMN NOT NULL without DEFAULT ("${clause.slice(0, 80)}") fails against populated tables and breaks rolling deployments.`,
    );
  }
  return violations;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("Usage: check-expand-only.mjs <migration.sql> [...]");
    process.exit(2);
  }
  const allViolations = [];
  for (const file of files) {
    const abs = path.resolve(file);
    if (!fs.existsSync(abs) || !abs.endsWith(".sql")) continue;
    const content = fs.readFileSync(abs, "utf8");
    allViolations.push(...checkExpandOnlySql(content, file));
  }
  if (allViolations.length > 0) {
    for (const v of allViolations) console.error(v);
    process.exit(1);
  }
  console.log(`✓ Expand-only migration check passed (${files.length} file(s))`);
}
