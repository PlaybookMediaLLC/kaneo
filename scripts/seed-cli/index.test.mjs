import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  formatHelp,
  parseCliArgs,
  resolveNonInteractiveModules,
  shouldRunInteractive,
} from "./args.mjs";
import {
  SEED_PRESETS,
  VALID_MODULE_NAMES,
  addedDependencies,
  getPreset,
  isMaximalSelection,
  resolveModules,
} from "./catalog.mjs";
import { buildSummaryNote, formatProgressMessage } from "./format.mjs";
import {
  PROGRESS_PREFIX,
  buildSeedCommandArgs,
  parseFinalSummary,
  parseProgressLine,
  redactDatabaseUrl,
  resolveDatabaseConfig,
  runSeed,
} from "./runner.mjs";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const cliPath = resolve(root, "scripts/seed-cli/index.mjs");

test("resolveModules enforces portal and team prerequisites in canonical order", () => {
  assert.deepEqual(resolveModules(["portal"]), ["portal"]);
  assert.deepEqual(resolveModules(["kaneo"]), ["portal", "kaneo"]);
  assert.deepEqual(resolveModules(["team"]), ["portal", "team"]);
  assert.deepEqual(resolveModules(["ai-studio"]), [
    "portal",
    "team",
    "ai-studio",
  ]);
  assert.deepEqual(resolveModules(["track-c", "kaneo", "track-c"]), [
    "portal",
    "team",
    "kaneo",
    "track-c",
  ]);
  assert.deepEqual(
    addedDependencies(["support-ops"], resolveModules(["support-ops"])),
    ["portal", "team"],
  );
  assert.throws(() => resolveModules([]), /At least one module is required/);
  assert.throws(
    () => resolveModules("portal,unknown-mod"),
    /Unknown seed module/,
  );
});

test("presets expand cleanly and reject unknown or interactive-only presets", () => {
  assert.equal(SEED_PRESETS.length, 4);
  assert.deepEqual(getPreset("maximal").modules, VALID_MODULE_NAMES);
  assert.equal(isMaximalSelection(getPreset("maximal").modules), true);
  assert.deepEqual(getPreset("ai-ops").modules, [
    "portal",
    "team",
    "ai-studio",
    "track-c",
  ]);
  assert.deepEqual(getPreset("support-content").modules, [
    "portal",
    "team",
    "support-ops",
  ]);
  assert.throws(() => getPreset("custom"), /Unknown preset/);
  assert.throws(() => getPreset("nope"), /Unknown preset/);
});

test("parseCliArgs and interactive detection handle flags and conflicts", () => {
  const defaults = parseCliArgs([]);
  assert.equal(shouldRunInteractive(defaults, true), true);
  assert.equal(shouldRunInteractive(defaults, false), false);

  const resetOnly = parseCliArgs(["--", "--reset"]);
  assert.equal(resetOnly.reset, true);
  assert.equal(shouldRunInteractive(resetOnly, true), true);

  const nonInteractive = parseCliArgs(["-y", "--json", "--preset=ai-ops"]);
  assert.equal(shouldRunInteractive(nonInteractive, true), false);
  assert.deepEqual(resolveNonInteractiveModules(nonInteractive), [
    "portal",
    "team",
    "ai-studio",
    "track-c",
  ]);

  const allFlag = parseCliArgs(["--all"]);
  assert.equal(shouldRunInteractive(allFlag, true), false);
  assert.deepEqual(resolveNonInteractiveModules(allFlag), VALID_MODULE_NAMES);

  const customModules = parseCliArgs(["--modules=support-ops"]);
  assert.deepEqual(resolveNonInteractiveModules(customModules), [
    "portal",
    "team",
    "support-ops",
  ]);

  assert.throws(
    () => parseCliArgs(["--maximal", "--modules=portal"]),
    /Cannot combine/,
  );
  assert.throws(
    () => parseCliArgs(["--preset=ai-ops", "--modules=portal"]),
    /Cannot combine/,
  );
  assert.throws(() => parseCliArgs(["extra-arg"]), /Unexpected positional/);
});

test("redactDatabaseUrl strips credentials and query parameters safely", () => {
  assert.equal(
    redactDatabaseUrl(
      "postgresql://kaneo:super-secret-pass@127.0.0.1:54480/kaneo?sslmode=disable",
    ),
    "127.0.0.1:54480/kaneo",
  );
  assert.equal(
    redactDatabaseUrl("postgres://user:pw@localhost/albus"),
    "localhost:5432/albus",
  );
  assert.equal(
    redactDatabaseUrl("not-a-url-secret-123"),
    "(invalid DATABASE_URL)",
  );
  assert.doesNotMatch(redactDatabaseUrl("not-a-url-secret-123"), /secret-123/);
});

test("resolveDatabaseConfig follows env -> active dev:demo -> .env precedence", async () => {
  const fromEnv = await resolveDatabaseConfig({
    env: { DATABASE_URL: "postgresql://u:pw@127.0.0.1:5432/mydb" },
    root,
    isPortOpen: async () => false,
    readEnvFile: () => ({}),
  });
  assert.equal(fromEnv.source, "env");
  assert.equal(fromEnv.target, "127.0.0.1:5432/mydb");

  const fromCacheDemo = await resolveDatabaseConfig({
    env: {},
    root: "/repo",
    demoSecretsFile: "/none/dev-demo.env",
    isPortOpen: async (port) => port === 55432,
    readEnvFile: (file) =>
      file.endsWith(".cache/dev-demo/secrets.env")
        ? { POSTGRES_PASSWORD: "p@ss/word", QUILLS_DEMO_PASSWORD: "demo" }
        : {},
  });
  assert.equal(fromCacheDemo.source, "dev-demo");
  assert.equal(
    fromCacheDemo.databaseUrl,
    "postgresql://kaneo:p%40ss%2Fword@127.0.0.1:55432/kaneo",
  );
  assert.equal(fromCacheDemo.target, "127.0.0.1:55432/kaneo");
  assert.equal(fromCacheDemo.secretsPath, ".cache/dev-demo/secrets.env");

  const fromRootEnv = await resolveDatabaseConfig({
    env: {},
    root: "/repo",
    demoSecretsFile: "/none/dev-demo.env",
    isPortOpen: async () => false,
    readEnvFile: (file) =>
      file === "/repo/.env"
        ? { DATABASE_URL: "postgresql://kaneo:pw@localhost:5432/kaneo" }
        : {},
  });
  assert.equal(fromRootEnv.source, ".env");
  assert.equal(fromRootEnv.target, "localhost:5432/kaneo");

  await assert.rejects(
    () =>
      resolveDatabaseConfig({
        env: {},
        root: "/repo",
        demoSecretsFile: "/none/dev-demo.env",
        isPortOpen: async () => false,
        readEnvFile: () => ({}),
      }),
    /No DATABASE_URL found/,
  );
});

test("progress stream parsing, summary extraction, and runSeed streaming work end-to-end", async () => {
  const startEvent = parseProgressLine(
    `${PROGRESS_PREFIX}{"event":"stage_start","stage":"ai-studio","label":"AI Studio & Releases"}`,
  );
  assert.deepEqual(startEvent, {
    event: "stage_start",
    stage: "ai-studio",
    label: "AI Studio & Releases",
  });
  assert.equal(
    formatProgressMessage(startEvent),
    "Seeding AI Studio & Releases...",
  );
  assert.equal(parseProgressLine("regular log line"), null);
  assert.equal(parseProgressLine(`${PROGRESS_PREFIX}{bad json`), null);

  const summary = parseFinalSummary([
    "some info",
    JSON.stringify({
      workspaceId: "quills_portal_demo",
      userId: "quills_portal_demo_user",
      modules: ["portal", "team"],
      counts: { portal: { posts: 12 } },
    }),
  ]);
  assert.equal(summary.workspaceId, "quills_portal_demo");

  assert.deepEqual(
    buildSeedCommandArgs({ modules: ["portal", "team"], reset: true }),
    [
      "pnpm",
      "--filter",
      "@kaneo/api",
      "exec",
      "tsx",
      "src/quills/dev/seed-portal.ts",
      "--json-progress",
      "--reset",
      "--modules=portal,team",
    ],
  );

  const seenEvents = [];
  const dbConfig = {
    databaseUrl: "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
    target: "127.0.0.1:54480/kaneo",
    source: "dev-demo",
    secretsPath: ".cache/dev-demo/secrets.env",
    demoStack: true,
  };
  const fakeSpawn = () => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    queueMicrotask(() => {
      child.stdout.write(
        `${PROGRESS_PREFIX}{"event":"stage_done","stage":"portal","label":"Portal & Feedback","counts":{"posts":12}}\n`,
      );
      child.stdout.write(
        `${JSON.stringify({ workspaceId: "quills_portal_demo", modules: ["portal"], counts: { portal: { posts: 12 } } })}\n`,
      );
      child.stdout.end();
      child.stderr.end();
      child.emit("close", 0);
    });
    return child;
  };

  const result = await runSeed({
    root,
    modules: ["portal"],
    reset: false,
    dbConfig,
    onProgress: (event) => seenEvents.push(event),
    spawnFn: fakeSpawn,
  });

  assert.equal(seenEvents.length, 1);
  assert.equal(result.summary.workspaceId, "quills_portal_demo");

  const noteText = buildSummaryNote({
    summary: result.summary,
    events: result.events,
    dbConfig,
    modules: ["portal"],
    env: {},
  });
  assert.match(noteText, /Portal & Feedback: posts: 12/);
  assert.match(noteText, /AI Studio:/);
  assert.match(noteText, /portal-demo@example\.test/);
  assert.doesNotMatch(noteText, /secret@/);
});

test("CLI --help exits 0 with usage text and unknown flags exit 2", () => {
  const helpResult = spawnSync(process.execPath, [cliPath, "--help"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(helpResult.status, 0);
  assert.equal(helpResult.stdout.trim(), formatHelp().trim());

  const badResult = spawnSync(process.execPath, [cliPath, "--unknown-flag"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(badResult.status, 2);

  const envWithoutDb = { PATH: process.env.PATH ?? "" };
  const badModule = spawnSync(process.execPath, [cliPath, "--modules=bogus"], {
    cwd: root,
    encoding: "utf8",
    env: envWithoutDb,
  });
  assert.equal(badModule.status, 1);
  assert.match(badModule.stderr, /Unknown seed module/);
  assert.doesNotMatch(badModule.stderr, /No DATABASE_URL found/);

  const badPreset = spawnSync(process.execPath, [cliPath, "--preset=bogus"], {
    cwd: root,
    encoding: "utf8",
    env: envWithoutDb,
  });
  assert.equal(badPreset.status, 1);
  assert.match(badPreset.stderr, /Unknown preset/);
  assert.doesNotMatch(badPreset.stderr, /No DATABASE_URL found/);
});
