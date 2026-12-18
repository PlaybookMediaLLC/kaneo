import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { buildSeedCommand, run } from "./seed.mjs";

const ROOT = "/tmp/kaneo-test";

test("seed command is registered", () => {
  assert.equal(typeof run, "function");
});

test("buildSeedCommand passes --reset and optional --modules to seed-portal.ts", () => {
  assert.deepEqual(buildSeedCommand(ROOT, {}), {
    command: "corepack",
    args: [
      "pnpm",
      "--filter",
      "@kaneo/api",
      "exec",
      "tsx",
      "src/quills/dev/seed-portal.ts",
    ],
  });

  assert.deepEqual(
    buildSeedCommand(ROOT, { reset: true, modules: "ai-studio" }),
    {
      command: "corepack",
      args: [
        "pnpm",
        "--filter",
        "@kaneo/api",
        "exec",
        "tsx",
        "src/quills/dev/seed-portal.ts",
        "--reset",
        "--modules=portal,team,ai-studio",
      ],
    },
  );
});

test("buildSeedCommand expands --maximal to all 6 modules", () => {
  assert.deepEqual(buildSeedCommand(ROOT, { maximal: true, reset: true }), {
    command: "corepack",
    args: [
      "pnpm",
      "--filter",
      "@kaneo/api",
      "exec",
      "tsx",
      "src/quills/dev/seed-portal.ts",
      "--reset",
      "--modules=portal,team,kaneo,ai-studio,support-ops,track-c",
    ],
  });
});

test("buildSeedCommand delegates --interactive to scripts/seed-cli/index.mjs without forwarding --maximal", () => {
  assert.deepEqual(buildSeedCommand(ROOT, { interactive: true, reset: true }), {
    command: process.execPath,
    args: [resolve(ROOT, "scripts/seed-cli/index.mjs"), "--reset"],
  });
  assert.deepEqual(
    buildSeedCommand(ROOT, { interactive: true, maximal: true, reset: true }),
    {
      command: process.execPath,
      args: [resolve(ROOT, "scripts/seed-cli/index.mjs"), "--reset"],
    },
  );
});

test("buildSeedCommand rejects conflicting --maximal and --modules or unknown modules", () => {
  assert.throws(
    () => buildSeedCommand(ROOT, { maximal: true, modules: "portal" }),
    /--maximal and --modules cannot be used together/,
  );
  assert.throws(
    () => buildSeedCommand(ROOT, { modules: "bogus" }),
    /Unknown seed module/,
  );
});

test("run executes spawned command, auto-resolves DATABASE_URL, and surfaces non-zero exit", async () => {
  const calls = [];
  const okSpawn = (command, args, opts) => {
    calls.push({ command, args, cwd: opts.cwd, env: opts.env });
    return { status: 0 };
  };
  const fakeDb = async () => ({
    databaseUrl: "postgresql://kaneo:demo@127.0.0.1:54480/kaneo",
    demoPassword: "demo-password",
  });
  assert.deepEqual(await run(ROOT, [], { maximal: true }, okSpawn, fakeDb), []);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, "corepack");
  assert.ok(
    calls[0].args.includes(
      "--modules=portal,team,kaneo,ai-studio,support-ops,track-c",
    ),
  );
  if (!process.env.DATABASE_URL) {
    assert.equal(
      calls[0].env.DATABASE_URL,
      "postgresql://kaneo:demo@127.0.0.1:54480/kaneo",
    );
  }

  await assert.rejects(
    () => run(ROOT, [], {}, () => ({ status: 2 }), fakeDb),
    /portal seed failed with exit 2/,
  );
});
