/**
 * Additional PostgreSQL migration safety rules (RLS, SECURITY DEFINER, lock safety).
 * Evaluated on NEW migrations in both Kaneo (`public`) and Quills (`quills`) lineages.
 */

const PERMISSIVE_RLS_PATTERNS = [
  {
    name: "PERMISSIVE RLS POLICY USING (true / 1=1 / NOT false)",
    regex:
      /\b(?:CREATE|ALTER)\s+POLICY\b[^;]*\bUSING\s*\(\s*\(*\s*(?:true|1\s*=\s*1|not\s+false)\s*\)*\s*\)/i,
  },
  {
    name: "PERMISSIVE RLS POLICY WITH CHECK (true / 1=1 / NOT false)",
    regex:
      /\b(?:CREATE|ALTER)\s+POLICY\b[^;]*\bWITH\s+CHECK\s*\(\s*\(*\s*(?:true|1\s*=\s*1|not\s+false)\s*\)*\s*\)/i,
  },
];

const CREATE_TABLE_RE =
  /\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:"[^"]+"|[a-z_][\w$]*)(?:\.(?:"[^"]+"|[a-z_][\w$]*))?)/gi;

const CREATE_INDEX_RE =
  /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?!CONCURRENTLY\b)(?:IF\s+NOT\s+EXISTS\s+)?(?:"[^"]+"|[a-z_][\w$]*)\s+ON\s+(?:ONLY\s+)?((?:"[^"]+"|[a-z_][\w$]*)(?:\.(?:"[^"]+"|[a-z_][\w$]*))?)/gi;

const DROP_INDEX_RE = /\bDROP\s+INDEX\s+(?!CONCURRENTLY\b)/gi;

const ADD_CONSTRAINT_VALID_RE =
  /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?((?:"[^"]+"|[a-z_][\w$]*)(?:\.(?:"[^"]+"|[a-z_][\w$]*))?)[^;]*\bADD\s+CONSTRAINT\b[^;]*\b(?:FOREIGN\s+KEY|CHECK)\b[^;]*/gi;

function normalizeIdent(raw) {
  return raw.replace(/"/g, "").toLowerCase();
}

function collectCreatedTables(stripped) {
  const tables = new Set();
  for (const m of stripped.matchAll(CREATE_TABLE_RE)) {
    const full = normalizeIdent(m[1]);
    tables.add(full);
    if (full.includes(".")) {
      tables.add(full.split(".").pop());
    }
  }
  return tables;
}

function checkQuillsTableRls(stripped, filePath, violations) {
  for (const m of stripped.matchAll(CREATE_TABLE_RE)) {
    const rawName = m[1];
    const norm = normalizeIdent(rawName);
    if (!norm.startsWith("quills.")) continue;
    const bare = norm.split(".").pop();
    const esc = bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const enableRe = new RegExp(
      `\\bALTER\\s+TABLE\\b[^;]*\\b${esc}\\b[^;]*\\bENABLE\\s+ROW\\s+LEVEL\\s+SECURITY\\b`,
      "i",
    );
    const forceRe = new RegExp(
      `\\bALTER\\s+TABLE\\b[^;]*\\b${esc}\\b[^;]*\\bFORCE\\s+ROW\\s+LEVEL\\s+SECURITY\\b`,
      "i",
    );
    if (!enableRe.test(stripped) || !forceRe.test(stripped)) {
      violations.push(
        `${filePath}: new Quills table "${rawName}" must include both ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY in the same migration.`,
      );
    }
  }
}

function checkSecurityDefiner(stripped, filePath, violations) {
  for (const stmt of stripped.split(";")) {
    if (!/\bSECURITY\s+DEFINER\b/i.test(stmt)) continue;
    if (!/\bSET\s+search_path\s*(?:=|\bTO\b)/i.test(stmt)) {
      violations.push(
        `${filePath}: SECURITY DEFINER function must pin a safe "SET search_path = ..." clause.`,
      );
    }
  }
}

function checkLockingDdlOnExistingTables(
  stripped,
  rawSql,
  filePath,
  violations,
) {
  if (rawSql.includes("-- expand-contract: allow-table-lock")) return;
  const createdTables = collectCreatedTables(stripped);

  for (const m of stripped.matchAll(CREATE_INDEX_RE)) {
    const table = normalizeIdent(m[1]);
    if (
      !createdTables.has(table) &&
      !createdTables.has(table.split(".").pop())
    ) {
      violations.push(
        `${filePath}: CREATE INDEX on existing table "${m[1]}" without CONCURRENTLY acquires a SHARE write lock. Use CONCURRENTLY or document "-- expand-contract: allow-table-lock".`,
      );
    }
  }

  if (DROP_INDEX_RE.test(stripped)) {
    DROP_INDEX_RE.lastIndex = 0;
    violations.push(
      `${filePath}: DROP INDEX without CONCURRENTLY acquires an ACCESS EXCLUSIVE lock. Use DROP INDEX CONCURRENTLY or document "-- expand-contract: allow-table-lock".`,
    );
  }

  for (const m of stripped.matchAll(ADD_CONSTRAINT_VALID_RE)) {
    const table = normalizeIdent(m[1]);
    if (createdTables.has(table) || createdTables.has(table.split(".").pop())) {
      continue;
    }
    if (!/\bNOT\s+VALID\b/i.test(m[0])) {
      violations.push(
        `${filePath}: ADD CONSTRAINT (FOREIGN KEY / CHECK) on existing table "${m[1]}" without NOT VALID scans the full table under a heavy lock. Add NOT VALID first, then VALIDATE CONSTRAINT.`,
      );
    }
  }
}

export function checkAdditionalMigrationSqlRules(
  stripped,
  rawSql,
  filePath,
  { requireManifestCapture = false } = {},
) {
  const violations = [];
  for (const { name, regex } of PERMISSIVE_RLS_PATTERNS) {
    if (regex.test(stripped)) {
      violations.push(
        `${filePath}: forbidden SQL pattern "${name}" in migration.`,
      );
    }
  }
  if (requireManifestCapture) {
    checkQuillsTableRls(stripped, filePath, violations);
  }
  checkSecurityDefiner(stripped, filePath, violations);
  checkLockingDdlOnExistingTables(stripped, rawSql, filePath, violations);
  return violations;
}
