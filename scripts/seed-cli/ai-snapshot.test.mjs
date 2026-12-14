import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  AI_PROVIDER_PRESETS,
  maskApiKey,
  readAiConfigStatus,
  testAiProviderConnection,
  writeAiConfig,
} from "./ai-config.mjs";
import { VALID_MODULE_NAMES } from "./catalog.mjs";
import {
  RESTORE_PREAMBLE,
  assertLocalSnapshotAllowed,
  computeSchemaFingerprint,
  fastResetMaximal,
  getSnapshotDir,
  listSnapshots,
  restoreSnapshot,
  sanitizeSnapshotName,
  saveSnapshot,
} from "./snapshot.mjs";

const repoRoot = resolve(fileURLToPath(new URL("../..", import.meta.url)));

function makeTempDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix));
}

function makeTempRepoWithJournals() {
  const dir = makeTempDir("kaneo-snap-test-");
  mkdirSync(join(dir, "apps/api/drizzle/meta"), { recursive: true });
  mkdirSync(join(dir, "apps/api/drizzle/quills/meta"), { recursive: true });
  writeFileSync(
    join(dir, "apps/api/drizzle/meta/_journal.json"),
    JSON.stringify({ version: "7", entries: [{ idx: 0, tag: "0000_init" }] }),
  );
  writeFileSync(
    join(dir, "apps/api/drizzle/quills/meta/_journal.json"),
    JSON.stringify({ version: "7", entries: [{ idx: 0, tag: "0000_quills" }] }),
  );
  return dir;
}

function createFakeSpawn({
  dumpSql = "-- sql dump\nSELECT 1;\n",
  exitCode = 0,
  stderr = "",
} = {}) {
  const calls = [];
  const spawnFn = (command, args, options) => {
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    const record = { command, args, env: options?.env, stdinChunks: [] };
    child.stdin.on("data", (chunk) => record.stdinChunks.push(String(chunk)));
    calls.push(record);

    const isDump = args.includes("pg_dump") || command === "pg_dump";
    if (isDump) {
      queueMicrotask(() => {
        if (stderr) child.stderr.write(stderr);
        if (dumpSql) child.stdout.write(dumpSql);
        child.stdout.end();
        child.stderr.end();
        child.emit("close", exitCode);
      });
    } else {
      child.stdin.on("finish", () => {
        if (stderr) child.stderr.write(stderr);
        child.stderr.end();
        child.emit("close", exitCode);
      });
    }
    return child;
  };
  return { spawnFn, calls };
}

test("AI_PROVIDER_PRESETS exposes all 5 presets with expected defaults", () => {
  assert.deepEqual(Object.keys(AI_PROVIDER_PRESETS), [
    "openrouter",
    "openai",
    "anthropic",
    "ollama",
    "off",
  ]);
  assert.equal(
    AI_PROVIDER_PRESETS.openrouter.baseUrl,
    "https://openrouter.ai/api/v1",
  );
  assert.equal(
    AI_PROVIDER_PRESETS.openrouter.model,
    "anthropic/claude-sonnet-5.5",
  );
  assert.equal(
    AI_PROVIDER_PRESETS.openrouter.embeddingModel,
    "openai/text-embedding-3-small",
  );
  assert.equal(AI_PROVIDER_PRESETS.openai.baseUrl, "https://api.openai.com/v1");
  assert.equal(AI_PROVIDER_PRESETS.openai.model, "gpt-4.1-mini");
  assert.equal(
    AI_PROVIDER_PRESETS.openai.embeddingModel,
    "text-embedding-3-small",
  );
  assert.equal(
    AI_PROVIDER_PRESETS.anthropic.baseUrl,
    "https://api.anthropic.com/v1",
  );
  assert.equal(AI_PROVIDER_PRESETS.anthropic.model, "claude-sonnet-4-5");
  assert.equal(AI_PROVIDER_PRESETS.ollama.baseUrl, "http://127.0.0.1:11434/v1");
  assert.equal(AI_PROVIDER_PRESETS.ollama.model, "llama3.2");
  assert.equal(AI_PROVIDER_PRESETS.ollama.defaultApiKey, "ollama-local");
  assert.equal(AI_PROVIDER_PRESETS.ollama.requiresApiKey, false);
});

test("maskApiKey never exposes the full secret key", () => {
  assert.equal(maskApiKey(""), "unset");
  assert.equal(maskApiKey(null), "unset");
  assert.equal(maskApiKey("shortkey"), "configured");
  assert.equal(maskApiKey("1234567890"), "configured");
  const full = "sk-or-v1-supersecretvalue99a1b2";
  const masked = maskApiKey(full);
  assert.equal(masked, "sk-...a1b2");
  assert.ok(!masked.includes("supersecret"));
  assert.notEqual(masked, full);
});

test("readAiConfigStatus and writeAiConfig persist 0o600 env and disable cleanly", () => {
  const dir = makeTempDir("kaneo-ai-test-");
  const filePath = join(dir, "nested", "quills-ai.env");
  try {
    const initial = readAiConfigStatus({ filePath });
    assert.equal(initial.enabled, false);
    assert.equal(initial.provider, "off");
    assert.equal(initial.keyPreview, "unset");

    const secret = "sk-or-v1-abcdefghijklmnop1234";
    const saved = writeAiConfig(
      {
        provider: "openrouter",
        apiKey: secret,
        model: "anthropic/claude-sonnet-5.5",
      },
      { filePath },
    );
    assert.equal(saved.enabled, true);
    assert.equal(saved.provider, "openrouter");
    assert.equal(saved.baseUrl, "https://openrouter.ai/api/v1");
    assert.equal(saved.model, "anthropic/claude-sonnet-5.5");
    assert.equal(saved.embeddingModel, "openai/text-embedding-3-small");
    assert.equal(saved.keyPreview, "sk-...1234");
    assert.equal("apiKey" in saved, false);
    assert.equal(statSync(filePath).mode & 0o777, 0o600);
    assert.equal(statSync(join(dir, "nested")).mode & 0o777, 0o700);

    const ollama = writeAiConfig({ provider: "ollama" }, { filePath });
    assert.equal(ollama.enabled, true);
    assert.equal(ollama.provider, "ollama");
    assert.equal(ollama.model, "llama3.2");
    assert.equal(ollama.embeddingModel, null);

    const disabled = writeAiConfig({ provider: "off" }, { filePath });
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.provider, "off");
    assert.equal(disabled.keyPreview, "unset");
    assert.match(readFileSync(filePath, "utf8"), /QUILLS_AI_API_KEY=\n/);

    assert.throws(
      () =>
        writeAiConfig(
          { provider: "openai", apiKey: "sk-bad\nINJECT=1" },
          { filePath },
        ),
      /Invalid newline/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("testAiProviderConnection sends provider headers, handles errors, and never leaks keys", async () => {
  const seen = [];
  const fakeFetch = async (url, init) => {
    seen.push({ url, init });
    return { ok: true, status: 200 };
  };

  const openAi = await testAiProviderConnection({
    baseUrl: "https://api.openai.com/v1/",
    apiKey: "sk-test-1234567890",
    fetchFn: fakeFetch,
  });
  assert.equal(openAi.ok, true);
  assert.equal(openAi.status, 200);
  assert.equal(seen[0].url, "https://api.openai.com/v1/models");
  assert.equal(seen[0].init.headers.Authorization, "Bearer sk-test-1234567890");
  assert.equal(seen[0].init.headers["x-api-key"], undefined);

  const anthropic = await testAiProviderConnection({
    baseUrl: "https://api.anthropic.com/v1",
    apiKey: "sk-ant-secret9999",
    fetchFn: fakeFetch,
  });
  assert.equal(anthropic.ok, true);
  assert.equal(seen[1].url, "https://api.anthropic.com/v1/models");
  assert.equal(seen[1].init.headers["x-api-key"], "sk-ant-secret9999");
  assert.equal(seen[1].init.headers["anthropic-version"], "2023-06-01");

  const secretKey = "sk-leak-check-secret-9999";
  const failedAuth = await testAiProviderConnection({
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: secretKey,
    fetchFn: async () => ({ ok: false, status: 401 }),
  });
  assert.equal(failedAuth.ok, false);
  assert.equal(failedAuth.status, 401);
  assert.ok(!failedAuth.message.includes(secretKey));

  const networkFail = await testAiProviderConnection({
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: secretKey,
    fetchFn: async () => {
      throw new Error(`request failed with token ${secretKey}`);
    },
  });
  assert.equal(networkFail.ok, false);
  assert.equal(networkFail.status, 0);
  assert.ok(!networkFail.message.includes(secretKey));
  assert.match(networkFail.message, /\[redacted\]/);

  const badUrl = await testAiProviderConnection({
    baseUrl: "file:///etc/passwd",
    apiKey: secretKey,
    fetchFn: fakeFetch,
  });
  assert.equal(badUrl.ok, false);
  assert.equal(badUrl.status, 0);
});

test("assertLocalSnapshotAllowed enforces local-only and non-production guards", () => {
  assert.doesNotThrow(() =>
    assertLocalSnapshotAllowed(
      "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
      "development",
    ),
  );
  assert.doesNotThrow(() =>
    assertLocalSnapshotAllowed(
      "postgres://kaneo:secret@localhost:5432/kaneo",
      "test",
    ),
  );
  assert.throws(
    () =>
      assertLocalSnapshotAllowed(
        "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
        "production",
      ),
    /NODE_ENV=production/,
  );
  assert.throws(
    () =>
      assertLocalSnapshotAllowed(
        "postgresql://kaneo:supersecret@db.prod.internal:5432/kaneo",
        "development",
      ),
    (err) => {
      assert.match(err.message, /Non-local host/);
      assert.ok(!err.message.includes("supersecret"));
      return true;
    },
  );
  assert.throws(
    () =>
      assertLocalSnapshotAllowed("http://127.0.0.1:5432/kaneo", "development"),
    /Unsupported protocol/,
  );
  assert.throws(
    () => assertLocalSnapshotAllowed("", "development"),
    /DATABASE_URL/,
  );
});

test("sanitizeSnapshotName accepts valid names and blocks path traversal", () => {
  assert.equal(sanitizeSnapshotName("maximal"), "maximal");
  assert.equal(sanitizeSnapshotName("before_demo-01"), "before_demo-01");
  assert.equal(sanitizeSnapshotName("a".repeat(48)), "a".repeat(48));

  for (const bad of [
    "",
    "../etc",
    "a/b",
    "a..b",
    "-leading",
    "_leading",
    "Upper",
    "has space",
    "a".repeat(49),
  ]) {
    assert.throws(() => sanitizeSnapshotName(bad), /Invalid snapshot name/);
  }
});

test("computeSchemaFingerprint hashes both Drizzle journals and detects changes", () => {
  const realHash = computeSchemaFingerprint(repoRoot);
  assert.match(realHash, /^[a-f0-9]{64}$/);
  assert.equal(computeSchemaFingerprint(repoRoot), realHash);

  const dir = makeTempRepoWithJournals();
  try {
    const h1 = computeSchemaFingerprint(dir);
    writeFileSync(
      join(dir, "apps/api/drizzle/quills/meta/_journal.json"),
      JSON.stringify({ version: "7", entries: [{ idx: 1, tag: "0001_new" }] }),
    );
    const h2 = computeSchemaFingerprint(dir);
    assert.notEqual(h1, h2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("saveSnapshot, listSnapshots, and restoreSnapshot work atomically and guard stale migrations", async () => {
  const dir = makeTempRepoWithJournals();
  try {
    const devDemoDb = {
      databaseUrl: "postgresql://kaneo:pw@127.0.0.1:54480/kaneo",
      target: "127.0.0.1:54480/kaneo",
      source: "dev-demo",
    };
    const dump = createFakeSpawn({ dumpSql: "CREATE TABLE t(id int);\n" });
    const meta = await saveSnapshot({
      root: dir,
      name: "baseline",
      dbConfig: devDemoDb,
      nodeEnv: "development",
      spawnFn: dump.spawnFn,
    });

    assert.equal(dump.calls[0].command, "docker");
    assert.deepEqual(dump.calls[0].args, [
      "exec",
      "-i",
      "kaneo-demo-postgres",
      "pg_dump",
      "-U",
      "kaneo",
      "-d",
      "kaneo",
      "--no-owner",
    ]);
    assert.ok(dump.calls[0].args.includes("--no-owner"));
    assert.ok(!dump.calls[0].args.includes("--no-privileges"));
    assert.ok(!dump.calls[0].args.includes("--clean"));
    assert.ok(!dump.calls[0].args.includes("--if-exists"));
    assert.equal(meta.name, "baseline");
    assert.equal(meta.target, "127.0.0.1:54480/kaneo");
    assert.equal(meta.schemaFingerprint, computeSchemaFingerprint(dir));
    assert.ok(meta.sizeBytes > 0);
    assert.deepEqual(readdirSync(getSnapshotDir(dir)).sort(), [
      "baseline.meta.json",
      "baseline.sql",
    ]);

    const listed = listSnapshots({ root: dir });
    assert.equal(listed.length, 1);
    assert.equal(listed[0].name, "baseline");
    assert.equal(listed[0].current, true);

    const restore = createFakeSpawn();
    const res = await restoreSnapshot({
      root: dir,
      name: "baseline",
      dbConfig: devDemoDb,
      nodeEnv: "development",
      spawnFn: restore.spawnFn,
    });
    assert.equal(res.name, "baseline");
    assert.equal(res.stale, false);
    assert.equal(restore.calls[0].command, "docker");
    assert.deepEqual(restore.calls[0].args, [
      "exec",
      "-i",
      "kaneo-demo-postgres",
      "psql",
      "--single-transaction",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "kaneo",
      "-d",
      "kaneo",
    ]);
    assert.match(RESTORE_PREAMBLE, /DROP SCHEMA %I CASCADE/);
    assert.match(RESTORE_PREAMBLE, /CREATE SCHEMA IF NOT EXISTS public;/);
    assert.equal(
      restore.calls[0].stdinChunks.join(""),
      `${RESTORE_PREAMBLE}CREATE TABLE t(id int);\n`,
    );

    // Mutate migration journal -> snapshot becomes stale and requires force
    writeFileSync(
      join(dir, "apps/api/drizzle/meta/_journal.json"),
      JSON.stringify({
        version: "7",
        entries: [{ idx: 1, tag: "0001_changed" }],
      }),
    );
    assert.equal(listSnapshots({ root: dir })[0].current, false);
    await assert.rejects(
      () =>
        restoreSnapshot({
          root: dir,
          name: "baseline",
          dbConfig: devDemoDb,
          nodeEnv: "development",
          spawnFn: restore.spawnFn,
        }),
      /stale/,
    );
    const forced = await restoreSnapshot({
      root: dir,
      name: "baseline",
      dbConfig: devDemoDb,
      force: true,
      nodeEnv: "development",
      spawnFn: restore.spawnFn,
    });
    assert.equal(forced.stale, true);

    // Non dev-demo local Postgres strips password from argv and uses PGPASSWORD env
    const localDb = {
      databaseUrl: "postgresql://kaneo:localpass@localhost:5432/kaneo",
      target: "localhost:5432/kaneo",
      source: ".env",
    };
    const localDump = createFakeSpawn({ dumpSql: "SELECT 42;\n" });
    await saveSnapshot({
      root: dir,
      name: "local-snap",
      dbConfig: localDb,
      nodeEnv: "development",
      spawnFn: localDump.spawnFn,
    });
    assert.equal(localDump.calls[0].command, "pg_dump");
    assert.ok(localDump.calls[0].args.includes("--no-owner"));
    assert.ok(!localDump.calls[0].args.includes("--no-privileges"));
    assert.ok(!localDump.calls[0].args.includes("--clean"));
    assert.ok(!localDump.calls[0].args.includes("--if-exists"));
    assert.ok(!localDump.calls[0].args.join(" ").includes("localpass"));
    assert.equal(localDump.calls[0].env.PGPASSWORD, "localpass");

    const localRestore = createFakeSpawn();
    await restoreSnapshot({
      root: dir,
      name: "local-snap",
      dbConfig: localDb,
      nodeEnv: "development",
      spawnFn: localRestore.spawnFn,
    });
    assert.equal(localRestore.calls[0].command, "psql");
    assert.deepEqual(localRestore.calls[0].args.slice(0, 3), [
      "--single-transaction",
      "-v",
      "ON_ERROR_STOP=1",
    ]);
    assert.ok(!localRestore.calls[0].args.join(" ").includes("localpass"));
    assert.equal(localRestore.calls[0].env.PGPASSWORD, "localpass");
    assert.equal(
      localRestore.calls[0].stdinChunks.join(""),
      `${RESTORE_PREAMBLE}SELECT 42;\n`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("saveSnapshot cleans up temp files on failure and fastResetMaximal uses snapshot cache", async () => {
  const dir = makeTempRepoWithJournals();
  try {
    const dbConfig = {
      databaseUrl: "postgresql://kaneo:pw@127.0.0.1:54480/kaneo",
      target: "127.0.0.1:54480/kaneo",
      source: "dev-demo",
    };
    const failing = createFakeSpawn({
      exitCode: 1,
      stderr: "pg_dump: connection refused",
    });
    await assert.rejects(
      () =>
        saveSnapshot({
          root: dir,
          name: "broken",
          dbConfig,
          nodeEnv: "development",
          spawnFn: failing.spawnFn,
        }),
      /pg_dump failed/,
    );
    assert.deepEqual(readdirSync(getSnapshotDir(dir)), []);

    // First fastResetMaximal seeds + saves snapshot
    let seedCalls = 0;
    const okSpawn = createFakeSpawn({
      dumpSql: "-- maximal dump\nSELECT 1;\n",
    });
    const first = await fastResetMaximal({
      root: dir,
      dbConfig,
      nodeEnv: "development",
      spawnFn: okSpawn.spawnFn,
      runSeedFn: async (seedOpts) => {
        seedCalls += 1;
        assert.deepEqual(seedOpts.modules, VALID_MODULE_NAMES);
        assert.equal(seedOpts.reset, true);
      },
    });
    assert.equal(first.mode, "seed");
    assert.equal(seedCalls, 1);
    assert.equal(first.snapshot.name, "maximal");

    // Second fastResetMaximal restores snapshot without calling runSeed
    const second = await fastResetMaximal({
      root: dir,
      dbConfig,
      nodeEnv: "development",
      spawnFn: okSpawn.spawnFn,
      runSeedFn: async () => {
        seedCalls += 1;
      },
    });
    assert.equal(second.mode, "snapshot");
    assert.equal(seedCalls, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
