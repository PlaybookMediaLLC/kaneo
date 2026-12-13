import { readFileSync } from "node:fs";
import { Client } from "pg";
import { expect, it } from "vite-plus/test";
import { ensureTestDatabaseMigrated } from "./helpers/database";

// Redirect only schema qualifiers into a rolled-back fixture. Never edit the
// actual Drizzle ledger or shadow an existing installation's public tables.
const repair = readFileSync(
  new URL(
    "../../apps/api/drizzle/0083_reconcile_tangled_maintenance.sql",
    import.meta.url,
  ),
  "utf8",
)
  .replaceAll("drizzle.__drizzle_migrations", "__drizzle_migrations")
  .replaceAll('"public".', '"tangled_fixture".');

it("repairs the isolated Tangled release and guards pending label deletions", async () => {
  await ensureTestDatabaseMigrated();
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query(`
      BEGIN;
      CREATE SCHEMA tangled_fixture;
      SET LOCAL search_path TO tangled_fixture;
      CREATE TABLE __drizzle_migrations (created_at bigint);
      CREATE TABLE workspace (id text PRIMARY KEY);
      CREATE TABLE task (id text PRIMARY KEY);
      CREATE TABLE job_lease (name text PRIMARY KEY);
      CREATE TABLE label (task_id text, workspace_id text, name text, deletion_started_at timestamp);
    `);
    await db.query(repair);
    const tables = "SELECT to_regclass('label_deletion') AS labels";
    expect((await db.query(tables)).rows).toEqual([{ labels: null }]);
    await db.query(`
      INSERT INTO __drizzle_migrations VALUES (1795859344311), (1795887239165);
      INSERT INTO task VALUES ('task');
      INSERT INTO workspace VALUES ('workspace');
    `);
    await db.query(repair);
    await db.query("SELECT last_scheduled_at FROM job_lease");
    await db.query("SELECT key FROM plugin_storage");
    await db.query("SELECT settings FROM workspace_plugin");
    await db.query(`
      INSERT INTO label_deletion
        (id, deletion_id, user_id, name, color, created_at, updated_at, task_id, workspace_id)
      VALUES ('id', 'delete', 'user', 'Bug', 'red', now(), now(), 'task', 'workspace')
    `);
    await db.query("SAVEPOINT assignment");
    await expect(
      db.query("INSERT INTO label VALUES ('task', 'workspace', 'Bug', NULL)"),
    ).rejects.toMatchObject({
      code: "23514",
      constraint: "label_assignment_pending_deletion",
    });
    await db.query("ROLLBACK TO assignment");
    await db.query(
      "INSERT INTO label VALUES ('task', 'workspace', 'Other', NULL)",
    );
    await db.query("INSERT INTO __drizzle_migrations VALUES (1796904340000)");
    await db.query(repair);
    expect((await db.query("SELECT name FROM label")).rows).toEqual([
      { name: "Other" },
    ]);
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
});
