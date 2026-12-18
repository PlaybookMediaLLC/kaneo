import { randomBytes } from "node:crypto";
import { rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { VALID_MODULE_NAMES } from "../seed-cli/catalog.mjs";
import { redactDatabaseUrl, runSeed } from "../seed-cli/runner.mjs";
import {
  assertLocalSnapshotAllowed,
  getSnapshotDir,
  restoreSnapshot,
  saveSnapshot,
} from "../seed-cli/snapshot.mjs";

const DEFAULT_ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

export function createDrillSnapshotName(pid = process.pid) {
  const suffix = randomBytes(4).toString("hex");
  return `ci-rls-drill-${pid}-${suffix}`.slice(0, 48);
}

export function cleanupSnapshotFiles(root, snapshotName) {
  const dir = getSnapshotDir(root);
  const files = [
    join(dir, `${snapshotName}.sql`),
    join(dir, `${snapshotName}.meta.json`),
  ];
  for (const file of files) {
    rmSync(file, { force: true });
  }
  return files;
}

export async function runSnapshotRlsDrill(options = {}) {
  const {
    root = DEFAULT_ROOT,
    env = process.env,
    databaseUrl = env.DATABASE_URL || env.QUILLS_TEST_DATABASE_URL,
    nodeEnv = env.NODE_ENV,
    snapshotName = createDrillSnapshotName(),
    deps = {},
  } = options;

  const {
    runSeedFn = runSeed,
    saveSnapshotFn = saveSnapshot,
    restoreSnapshotFn = restoreSnapshot,
    cleanupFn = cleanupSnapshotFiles,
  } = deps;

  assertLocalSnapshotAllowed(databaseUrl, nodeEnv);

  const modules = [...VALID_MODULE_NAMES];
  const dbConfig = {
    databaseUrl,
    target: redactDatabaseUrl(databaseUrl),
    source: "env",
  };

  try {
    const initialSeed = await runSeedFn({
      root,
      modules,
      reset: true,
      dbConfig,
      env,
    });
    const snapshotMeta = await saveSnapshotFn({
      root,
      name: snapshotName,
      dbConfig,
      nodeEnv,
    });
    if (!snapshotMeta || !(snapshotMeta.sizeBytes > 0)) {
      throw new Error("Snapshot save did not report a non-empty dump.");
    }
    const restoreResult = await restoreSnapshotFn({
      root,
      name: snapshotName,
      dbConfig,
      nodeEnv,
    });
    const idempotentSeed = await runSeedFn({
      root,
      modules,
      reset: false,
      dbConfig,
      env,
    });
    return {
      snapshotName,
      target: dbConfig.target,
      modules,
      initialSummary: initialSeed?.summary ?? null,
      snapshotMeta,
      restoreResult,
      idempotentSummary: idempotentSeed?.summary ?? null,
    };
  } finally {
    cleanupFn(root, snapshotName);
  }
}

async function main() {
  const result = await runSnapshotRlsDrill();
  console.log(
    JSON.stringify(
      {
        status: "ok",
        target: result.target,
        modules: result.modules,
        snapshotBytes: result.snapshotMeta.sizeBytes,
        restoreDurationMs: result.restoreResult.durationMs,
        workspaceId:
          result.idempotentSummary?.workspaceId ??
          result.initialSummary?.workspaceId ??
          null,
      },
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await main();
}
