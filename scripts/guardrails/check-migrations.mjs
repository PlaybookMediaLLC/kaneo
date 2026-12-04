#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkExpandOnlySql } from "../ci/check-expand-only.mjs";
import { gitExec, resolveBaseRef } from "./git-utils.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const LINEAGES = [
  {
    name: "kaneo-public",
    dir: "apps/api/drizzle",
    requireManifestCapture: false,
  },
  {
    name: "quills",
    dir: "apps/api/drizzle/quills",
    requireManifestCapture: true,
  },
];

const FORBIDDEN_NEW_MIGRATION_PATTERNS = [
  {
    name: "DROP ... CASCADE",
    regex: /\bDROP\s+(TABLE|SCHEMA|INDEX|CONSTRAINT|COLUMN)\b[^;]*\bCASCADE\b/i,
  },
  {
    name: "DISABLE ROW LEVEL SECURITY",
    regex: /\bDISABLE\s+ROW\s+LEVEL\s+SECURITY\b/i,
  },
  {
    name: "NO FORCE ROW LEVEL SECURITY",
    regex: /\bNO\s+FORCE\s+ROW\s+LEVEL\s+SECURITY\b/i,
  },
];

function skipSingleQuotedLiteral(sql, start) {
  let out = sql[start];
  let i = start + 1;
  while (i < sql.length) {
    const ch = sql[i];
    out += ch;
    if (ch === "'" && sql[i + 1] === "'") {
      out += "'";
      i += 2;
      continue;
    }
    i += 1;
    if (ch === "'") break;
  }
  return { out, nextIndex: i };
}

function skipBlockComment(sql, start) {
  let i = start + 2;
  while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i += 1;
  return i + 2;
}

export function stripSqlComments(sql) {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "'") {
      const lit = skipSingleQuotedLiteral(sql, i);
      out += lit.out;
      i = lit.nextIndex;
    } else if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i += 1;
    } else if (ch === "/" && next === "*") {
      i = skipBlockComment(sql, i);
      out += " ";
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function recordNameStatus(output, sets) {
  for (const rawLine of output.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const [status, filePath] = line.split("\t");
    if (!filePath?.endsWith(".sql")) continue;
    if (status === "A") sets.added.add(filePath);
    else if (status === "D") sets.deleted.add(filePath);
    else sets.modified.add(filePath);
  }
}

function collectLocalWorkingTreeDiff(
  rootDir,
  sets,
  { stagedOnly = false } = {},
) {
  const diffCommands = stagedOnly
    ? [
        [
          "diff",
          "--cached",
          "--name-status",
          "--no-renames",
          "--",
          "apps/api/drizzle",
        ],
      ]
    : [
        [
          "diff",
          "--cached",
          "--name-status",
          "--no-renames",
          "--",
          "apps/api/drizzle",
        ],
        ["diff", "--name-status", "--no-renames", "--", "apps/api/drizzle"],
      ];

  for (const args of diffCommands) {
    try {
      recordNameStatus(gitExec(rootDir, args), sets);
    } catch {
      // Ignore if not in a git worktree.
    }
  }
  if (stagedOnly) return;
  try {
    const untracked = gitExec(rootDir, [
      "ls-files",
      "--others",
      "--exclude-standard",
      "--",
      "apps/api/drizzle",
    ]);
    for (const rawLine of untracked.split("\n")) {
      const filePath = rawLine.trim();
      if (filePath.endsWith(".sql")) sets.added.add(filePath);
    }
  } catch {
    // Ignore outside git.
  }
}

function getGitMigrationDiff(baseRef, rootDir, { stagedOnly = false } = {}) {
  const sets = {
    added: new Set(),
    modified: new Set(),
    deleted: new Set(),
    errors: [],
  };

  if (baseRef) {
    try {
      const committed = gitExec(rootDir, [
        "diff",
        "--name-status",
        "--no-renames",
        `${baseRef}...HEAD`,
        "--",
        "apps/api/drizzle",
      ]);
      recordNameStatus(committed, sets);
    } catch (error) {
      if (process.env.CI === "true") {
        sets.errors.push(
          `Failed to diff migrations against base ref "${baseRef}": ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  } else if (process.env.CI === "true") {
    sets.errors.push(
      "Cannot verify migration immutability in CI: base git ref is unavailable (ensure checkout uses fetch-depth: 0).",
    );
  }

  collectLocalWorkingTreeDiff(rootDir, sets, { stagedOnly });
  // A file added in working tree/branch is new, not an edit to an applied migration.
  for (const addedFile of sets.added) {
    sets.modified.delete(addedFile);
  }
  return sets;
}

function listLineageSqlNames(lineage, rootDir, stagedOnly) {
  if (stagedOnly) {
    const prefix = `${lineage.dir}/`;
    const raw = gitExec(rootDir, [
      "--literal-pathspecs",
      "ls-files",
      "--cached",
      "-z",
      "--",
      lineage.dir,
    ]);
    const names = [];
    for (const entry of raw.split("\0")) {
      if (!entry) continue;
      const normalized = entry.replace(/\\/g, "/");
      if (!normalized.startsWith(prefix)) continue;
      const rest = normalized.slice(prefix.length);
      if (!rest.includes("/") && rest.endsWith(".sql")) names.push(rest);
    }
    return names.sort();
  }
  const absDir = join(rootDir, lineage.dir);
  if (!existsSync(absDir)) return [];
  return readdirSync(absDir).filter((name) => name.endsWith(".sql"));
}

function findOrphanSqlFiles(lineage, sqlNames, seenTags) {
  const orphans = [];
  for (const fileName of sqlNames) {
    const tag = fileName.slice(0, -4);
    if (!seenTags.has(tag)) {
      orphans.push(
        `${lineage.name}: orphaned SQL migration not listed in _journal.json: ${lineage.dir}/${fileName}`,
      );
    }
  }
  return orphans;
}

export function validateLineageJournal(
  lineage,
  rootDir = ROOT,
  readFile = null,
  { stagedOnly = false } = {},
) {
  const violations = [];
  const absDir = join(rootDir, lineage.dir);
  const relJournalPath = `${lineage.dir}/meta/_journal.json`;
  const journalPath = join(absDir, "meta", "_journal.json");

  const rawJournal = readFile
    ? readFile(relJournalPath)
    : existsSync(journalPath)
      ? readFileSync(journalPath, "utf8")
      : null;

  if (rawJournal == null) {
    return [`${lineage.name}: missing Drizzle journal at ${relJournalPath}`];
  }

  let journal;
  try {
    journal = JSON.parse(rawJournal);
  } catch (error) {
    return [
      `${lineage.name}: invalid JSON in _journal.json (${error instanceof Error ? error.message : String(error)})`,
    ];
  }

  const entries = Array.isArray(journal.entries) ? journal.entries : [];
  const sqlNames = listLineageSqlNames(lineage, rootDir, stagedOnly);
  const sqlNameSet = new Set(sqlNames);
  const seenTags = new Set();

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry.idx !== index) {
      violations.push(
        `${lineage.name}: journal entry ${entry.tag} has idx=${entry.idx}, expected ${index}`,
      );
    }
    if (seenTags.has(entry.tag)) {
      violations.push(
        `${lineage.name}: duplicate migration tag "${entry.tag}"`,
      );
    }
    seenTags.add(entry.tag);
    if (!sqlNameSet.has(`${entry.tag}.sql`)) {
      violations.push(
        `${lineage.name}: journal references missing SQL file ${lineage.dir}/${entry.tag}.sql`,
      );
    }
  }

  violations.push(...findOrphanSqlFiles(lineage, sqlNames, seenTags));
  return violations;
}

export function validateNewMigrationSql(
  filePath,
  sql,
  { requireManifestCapture = false } = {},
) {
  const allowContract = sql.includes("-- expand-contract: allow-contract");
  const stripped = stripSqlComments(sql);
  const violations = allowContract
    ? []
    : [...checkExpandOnlySql(stripped, filePath)];

  for (const { name, regex } of FORBIDDEN_NEW_MIGRATION_PATTERNS) {
    if (regex.test(stripped)) {
      violations.push(
        `${filePath}: forbidden SQL pattern "${name}" in migration.`,
      );
    }
  }

  if (requireManifestCapture) {
    const trimmed = stripped.trim();
    if (
      !/SELECT\s+quills_migrations\.capture_schema_manifest\(\)\s*;?\s*$/i.test(
        trimmed,
      )
    ) {
      violations.push(
        `${filePath}: new Quills migration must finish with "SELECT quills_migrations.capture_schema_manifest();" as its final statement.`,
      );
    }
  }

  return violations;
}

export function checkMigrations({
  rootDir = ROOT,
  baseRef = null,
  stagedOnly = false,
  readFile = null,
} = {}) {
  const violations = [];

  for (const lineage of LINEAGES) {
    violations.push(
      ...validateLineageJournal(lineage, rootDir, readFile, { stagedOnly }),
    );
  }

  const diff = getGitMigrationDiff(baseRef, rootDir, { stagedOnly });
  violations.push(...diff.errors);

  for (const filePath of diff.modified) {
    violations.push(
      `${filePath}: applied migration SQL was modified. Never edit historical migrations; add a forward migration instead.`,
    );
  }
  for (const filePath of diff.deleted) {
    violations.push(
      `${filePath}: applied migration SQL was deleted. Never rewrite migration history.`,
    );
  }
  for (const filePath of diff.added) {
    const sql = readFile
      ? readFile(filePath)
      : existsSync(join(rootDir, filePath))
        ? readFileSync(join(rootDir, filePath), "utf8")
        : null;
    if (sql == null) continue;
    const isQuills = filePath.startsWith("apps/api/drizzle/quills/");
    violations.push(
      ...validateNewMigrationSql(filePath, sql, {
        requireManifestCapture: isQuills,
      }),
    );
  }

  return {
    ok: violations.length === 0,
    violations,
    checkedAdded: diff.added.size,
    checkedModified: diff.modified.size,
  };
}

function main() {
  const args = process.argv.slice(2);
  const baseIdx = args.indexOf("--base");
  const baseRef = resolveBaseRef(ROOT, baseIdx >= 0 ? args[baseIdx + 1] : null);
  const result = checkMigrations({ rootDir: ROOT, baseRef });

  if (!result.ok) {
    for (const violation of result.violations) {
      console.error(`✗ ${violation}`);
    }
    process.exit(1);
  }
  console.log(
    `✓ Migration guardrails passed (kaneo + quills journals valid, ${result.checkedAdded} added SQL checked)`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
