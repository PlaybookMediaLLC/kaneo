import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { VALID_MODULE_NAMES } from "../seed-cli/catalog.mjs";
import { getSnapshotDir } from "../seed-cli/snapshot.mjs";
import {
  cleanupSnapshotFiles,
  createDrillSnapshotName,
  runSnapshotRlsDrill,
} from "./snapshot-rls-drill.mjs";

const LOCAL_URL = "postgresql://postgres:postgres@localhost:5432/quills_drill";

test("createDrillSnapshotName matches snapshot naming constraints", () => {
  const name = createDrillSnapshotName(12345);
  assert.match(name, /^[a-z0-9][a-z0-9_-]{0,47}$/);
});

test("runSnapshotRlsDrill executes seed(--reset) -> save -> restore -> seed(idempotent) and cleans up", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "rls-drill-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const snapshotName = "ci-rls-drill-test";
  const calls = [];

  const result = await runSnapshotRlsDrill({
    root,
    databaseUrl: LOCAL_URL,
    nodeEnv: "test",
    snapshotName,
    deps: {
      runSeedFn: async (opts) => {
        calls.push({ step: "seed", reset: opts.reset, modules: opts.modules });
        return { summary: { workspaceId: "quills_portal_demo" } };
      },
      saveSnapshotFn: async (opts) => {
        calls.push({
          step: "save",
          name: opts.name,
          source: opts.dbConfig.source,
        });
        const dir = getSnapshotDir(root);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, `${opts.name}.sql`), "-- dump\n");
        writeFileSync(join(dir, `${opts.name}.meta.json`), "{}");
        return { name: opts.name, sizeBytes: 128, durationMs: 12 };
      },
      restoreSnapshotFn: async (opts) => {
        calls.push({ step: "restore", name: opts.name });
        return {
          name: opts.name,
          sizeBytes: 128,
          durationMs: 15,
          stale: false,
        };
      },
    },
  });

  assert.deepEqual(calls, [
    { step: "seed", reset: true, modules: [...VALID_MODULE_NAMES] },
    { step: "save", name: snapshotName, source: "env" },
    { step: "restore", name: snapshotName },
    { step: "seed", reset: false, modules: [...VALID_MODULE_NAMES] },
  ]);
  assert.equal(result.target, "localhost:5432/quills_drill");
  assert.equal(result.idempotentSummary.workspaceId, "quills_portal_demo");

  const dir = getSnapshotDir(root);
  assert.equal(existsSync(join(dir, `${snapshotName}.sql`)), false);
  assert.equal(existsSync(join(dir, `${snapshotName}.meta.json`)), false);
});

test("runSnapshotRlsDrill cleans up temporary snapshot files even when restore fails", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "rls-drill-fail-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const snapshotName = "ci-rls-drill-fail";

  await assert.rejects(
    () =>
      runSnapshotRlsDrill({
        root,
        databaseUrl: LOCAL_URL,
        nodeEnv: "test",
        snapshotName,
        deps: {
          runSeedFn: async () => ({
            summary: { workspaceId: "quills_portal_demo" },
          }),
          saveSnapshotFn: async (opts) => {
            const dir = getSnapshotDir(root);
            mkdirSync(dir, { recursive: true });
            writeFileSync(join(dir, `${opts.name}.sql`), "-- dump\n");
            writeFileSync(join(dir, `${opts.name}.meta.json`), "{}");
            return { name: opts.name, sizeBytes: 64, durationMs: 5 };
          },
          restoreSnapshotFn: async () => {
            throw new Error(
              "psql failed (1): permission denied for schema quills",
            );
          },
        },
      }),
    /permission denied for schema quills/,
  );

  const dir = getSnapshotDir(root);
  assert.equal(existsSync(join(dir, `${snapshotName}.sql`)), false);
  assert.equal(existsSync(join(dir, `${snapshotName}.meta.json`)), false);
});

test("runSnapshotRlsDrill falls back to QUILLS_TEST_DATABASE_URL and rejects non-local or production targets", async () => {
  await assert.rejects(
    () =>
      runSnapshotRlsDrill({
        env: { NODE_ENV: "production", DATABASE_URL: LOCAL_URL },
      }),
    /NODE_ENV=production/,
  );
  await assert.rejects(
    () =>
      runSnapshotRlsDrill({
        env: {
          NODE_ENV: "test",
          DATABASE_URL: "postgresql://user:pass@db.prod.example.com:5432/app",
        },
      }),
    /Non-local host/,
  );

  const seenUrls = [];
  await runSnapshotRlsDrill({
    env: { NODE_ENV: "test", QUILLS_TEST_DATABASE_URL: LOCAL_URL },
    deps: {
      runSeedFn: async (opts) => {
        seenUrls.push(opts.dbConfig.databaseUrl);
        return { summary: { workspaceId: "quills_portal_demo" } };
      },
      saveSnapshotFn: async () => ({ sizeBytes: 42 }),
      restoreSnapshotFn: async () => ({ durationMs: 4 }),
      cleanupFn: () => [],
    },
  });
  assert.deepEqual(seenUrls, [LOCAL_URL, LOCAL_URL]);
});

test("cleanupSnapshotFiles removes missing files without throwing", (t) => {
  const root = mkdtempSync(join(tmpdir(), "rls-drill-clean-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = cleanupSnapshotFiles(root, "nonexistent");
  assert.equal(files.length, 2);
});
