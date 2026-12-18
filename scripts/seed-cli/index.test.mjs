import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  VALID_COMMANDS,
  formatHelp,
  parseCliArgs,
  resolveEffectiveCommand,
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
import {
  buildStatusJson,
  buildStatusNote,
  buildSummaryNote,
  formatProgressMessage,
  formatServiceSummary,
} from "./format.mjs";
import {
  PROGRESS_PREFIX,
  buildSeedCommandArgs,
  parseFinalSummary,
  parseProgressLine,
  readLocalCredentials,
  redactDatabaseUrl,
  resolveDatabaseConfig,
  runSeed,
} from "./runner.mjs";
import { buildDevDemoSpec, buildWwwSpec, probeServices } from "./stack.mjs";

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

test("subcommands (menu, start, seed, www, status) parse and route cleanly", () => {
  assert.equal(resolveEffectiveCommand(parseCliArgs([]), true), "menu");
  assert.equal(resolveEffectiveCommand(parseCliArgs([]), false), "seed");
  assert.equal(resolveEffectiveCommand(parseCliArgs(["menu"]), true), "menu");
  assert.equal(resolveEffectiveCommand(parseCliArgs(["www"]), false), "www");
  assert.equal(
    resolveEffectiveCommand(parseCliArgs(["status", "--json"]), false),
    "status",
  );
  assert.equal(
    resolveEffectiveCommand(parseCliArgs(["--yes", "--maximal"]), true),
    "seed",
  );
  const start = parseCliArgs(["start", "--reset", "--www", "--preset=ai-ops"]);
  assert.equal(start.command, "start");
  assert.equal(start.reset, true);
  assert.equal(start.www, true);
  assert.equal(start.preset, "ai-ops");

  const seedWithDash = parseCliArgs(["seed", "--", "--yes", "--reset"]);
  assert.equal(seedWithDash.command, "seed");
  assert.equal(seedWithDash.yes, true);
  assert.equal(seedWithDash.reset, true);

  assert.throws(
    () => parseCliArgs(["seed", "--www"]),
    /Cannot use --www with "seed"/,
  );
  assert.throws(
    () => parseCliArgs(["start", "--json"]),
    /Cannot use --json with "start"/,
  );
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
    demoPassword: "local-demo-password",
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
    wwwRunning: true,
  });
  assert.match(noteText, /Portal & Feedback: posts: 12/);
  assert.match(noteText, /AI Studio:/);
  assert.match(noteText, /Operator:/);
  assert.match(noteText, /QA Monitors:/);
  assert.match(noteText, /Channels:/);
  assert.match(noteText, /Help Center:/);
  assert.match(noteText, /Status Page:/);
  assert.match(noteText, /Billing:/);
  assert.match(noteText, /Marketing Site:\s+http:\/\/localhost:3002/);
  assert.match(
    noteText,
    /Teammate: {2}portal-demo@example\.test {2}local-demo-password/,
  );
  assert.match(
    noteText,
    /Customer: {2}portal-customer@example\.test {2}local-demo-password/,
  );
  assert.doesNotMatch(noteText, /secret@/);
});

test("status formatting, port probing, and stack specs expose links & credentials safely", async () => {
  const services = await probeServices({
    isPortOpen: async (port, host) =>
      port === 5190 || port === 1390 || (port === 3002 && host === "::1"),
  });
  assert.equal(services.web.running, true);
  assert.equal(services.api.running, true);
  assert.equal(services.www.running, true);
  assert.equal(services.mailpit.running, false);
  assert.equal(services.db.running, false);
  assert.match(
    formatServiceSummary(services),
    /Web :5190 up \| API :1390 up \| Marketing :3002 up/,
  );

  const statusInput = {
    services,
    dbConfig: {
      databaseUrl: "postgresql://kaneo:topsecret@127.0.0.1:54480/kaneo",
      target: "127.0.0.1:54480/kaneo",
      source: "dev-demo",
      secretsPath: "/home/.config/kaneo/dev-demo.env",
      demoPassword: "pw-demo-123",
      demoStack: true,
    },
    demoPassword: "pw-demo-123",
    secretsPath: "/home/.config/kaneo/dev-demo.env",
    env: {},
  };
  const statusText = buildStatusNote(statusInput);
  for (const snippet of [
    "http://127.0.0.1:5190/portal/quills_portal_demo",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/conversations/all",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/operator",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/qa-monitors",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/settings/conversations/channels",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/help-center",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/status-page",
    "http://127.0.0.1:5190/feedback/quills_portal_demo/settings/billing",
    "http://127.0.0.1:5190/dashboard/workspace/quills_portal_demo",
    "http://localhost:3002",
    "http://127.0.0.1:51391",
    "http://127.0.0.1:1390/api/health",
    "portal-demo@example.test  pw-demo-123",
    "portal-customer@example.test  pw-demo-123",
  ]) {
    assert.ok(statusText.includes(snippet), `Missing snippet: ${snippet}`);
  }
  assert.doesNotMatch(statusText, /topsecret/);

  const payload = buildStatusJson(statusInput);
  assert.equal(payload.database.target, "127.0.0.1:54480/kaneo");
  assert.equal("databaseUrl" in payload.database, false);
  assert.equal(payload.accounts.teammate.password, "pw-demo-123");
  assert.equal(payload.urls.marketing, "http://localhost:3002");

  const creds = readLocalCredentials({
    env: {},
    root: "/repo",
    demoSecretsFile: "/cfg/dev-demo.env",
    readEnvFile: (file) =>
      file === "/cfg/dev-demo.env" ? { QUILLS_DEMO_PASSWORD: "saved-pw" } : {},
  });
  assert.equal(creds.demoPassword, "saved-pw");

  const partialSpec = buildDevDemoSpec({
    root,
    reset: true,
    modules: ["portal", "team"],
  });
  assert.ok(partialSpec.args.includes("--reset"));
  assert.ok(partialSpec.args.includes("--modules=portal,team"));
  const maximalSpec = buildDevDemoSpec({
    root,
    reset: false,
    modules: VALID_MODULE_NAMES,
  });
  assert.equal(
    maximalSpec.args.some((arg) => arg.startsWith("--modules=")),
    false,
  );
  assert.deepEqual(buildWwwSpec().args, [
    "pnpm",
    "--filter",
    "@kaneo/www",
    "dev",
  ]);
});

test("CLI --help exits 0 with usage text and unknown flags exit 2", () => {
  const helpResult = spawnSync(process.execPath, [cliPath, "--help"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(helpResult.status, 0);
  assert.equal(helpResult.stdout.trim(), formatHelp().trim());

  const seedHelpResult = spawnSync(
    process.execPath,
    [cliPath, "seed", "--help"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(seedHelpResult.status, 0);
  assert.equal(seedHelpResult.stdout.trim(), formatHelp().trim());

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

test("DX subcommands parse positional args, flags, and reject invalid combinations", () => {
  for (const cmd of [
    "menu",
    "start",
    "seed",
    "status",
    "www",
    "open",
    "otp",
    "simulate",
    "ai",
    "snapshot",
    "doctor",
    "psql",
    "studio",
    "sandbox",
    "checks",
  ]) {
    assert.ok(VALID_COMMANDS.includes(cmd), `Missing command: ${cmd}`);
    const parsed = parseCliArgs([cmd]);
    assert.equal(resolveEffectiveCommand(parsed, false), cmd);
    assert.equal(resolveEffectiveCommand(parsed, true), cmd);
  }

  const openTarget = parseCliArgs(["open", "ai-studio"]);
  assert.equal(openTarget.command, "open");
  assert.equal(openTarget.arg1, "ai-studio");
  assert.equal(openTarget.arg2, null);
  assert.throws(
    () => parseCliArgs(["open", "inbox", "extra"]),
    /Unexpected positional argument: extra/,
  );

  const otpDefault = parseCliArgs(["otp"]);
  assert.equal(otpDefault.copy, true);
  assert.equal(otpDefault.watch, false);

  const otpFlags = parseCliArgs(["otp", "--watch", "--no-copy", "--json"]);
  assert.equal(otpFlags.watch, true);
  assert.equal(otpFlags.copy, false);
  assert.equal(otpFlags.json, true);
  assert.throws(() => parseCliArgs(["otp", "extra"]), /Unexpected positional/);
  assert.throws(
    () => parseCliArgs(["seed", "--no-copy"]),
    /Cannot use --no-copy with "seed"/,
  );
  assert.throws(() => parseCliArgs(["--watch"]), /requires the "otp"/);

  const sim = parseCliArgs([
    "simulate",
    "whatsapp",
    "--message",
    "hello",
    "--setup-test-secret",
    "--json",
  ]);
  assert.equal(sim.command, "simulate");
  assert.equal(sim.arg1, "whatsapp");
  assert.equal(sim.message, "hello");
  assert.equal(sim.setupTestSecret, true);
  assert.equal(sim.json, true);
  assert.throws(
    () => parseCliArgs(["simulate", "email", "extra"]),
    /Unexpected positional/,
  );
  assert.throws(
    () => parseCliArgs(["seed", "--message", "hi"]),
    /Cannot use --message with "seed"/,
  );
  assert.throws(
    () => parseCliArgs(["seed", "--setup-test-secret"]),
    /Cannot use --setup-test-secret with "seed"/,
  );

  const aiJson = parseCliArgs(["ai", "--json"]);
  assert.equal(aiJson.command, "ai");
  assert.equal(aiJson.json, true);
  assert.throws(() => parseCliArgs(["ai", "extra"]), /Unexpected positional/);

  const snapSave = parseCliArgs(["snapshot", "save", "before-demo"]);
  assert.equal(snapSave.command, "snapshot");
  assert.equal(snapSave.arg1, "save");
  assert.equal(snapSave.arg2, "before-demo");

  const snapRestore = parseCliArgs([
    "snapshot",
    "restore",
    "maximal",
    "--force",
    "--json",
  ]);
  assert.equal(snapRestore.arg1, "restore");
  assert.equal(snapRestore.arg2, "maximal");
  assert.equal(snapRestore.force, true);
  assert.equal(snapRestore.json, true);
  assert.throws(
    () => parseCliArgs(["snapshot", "save", "a", "b"]),
    /Unexpected positional argument: b/,
  );
  assert.throws(
    () => parseCliArgs(["seed", "--force"]),
    /Cannot use --force with "seed"/,
  );

  const doc = parseCliArgs(["doctor", "--json"]);
  assert.equal(doc.command, "doctor");
  assert.equal(doc.json, true);

  const chk = parseCliArgs(["checks", "guardrails"]);
  assert.equal(chk.command, "checks");
  assert.equal(chk.arg1, "guardrails");
  assert.throws(
    () => parseCliArgs(["checks", "guardrails", "extra"]),
    /Unexpected positional/,
  );

  for (const noPosCmd of [
    "seed",
    "status",
    "start",
    "www",
    "psql",
    "studio",
    "sandbox",
  ]) {
    assert.throws(
      () => parseCliArgs([noPosCmd, "extra-arg"]),
      /Unexpected positional argument: extra-arg/,
    );
  }
  for (const noJsonCmd of ["open", "psql", "studio", "sandbox", "checks"]) {
    assert.throws(
      () => parseCliArgs([noJsonCmd, "--json"]),
      new RegExp(`Cannot use --json with "${noJsonCmd}"`),
    );
  }
});

test("CLI DX subcommands execute non-interactively and format help cleanly", () => {
  const help = formatHelp();
  for (const token of [
    "open [target]",
    "otp",
    "simulate [event]",
    "ai",
    "snapshot [action] [name]",
    "doctor",
    "psql",
    "studio",
    "sandbox",
    "checks [checkId]",
    "--watch",
    "--no-copy",
    "--message <text>",
    "--setup-test-secret",
    "--force",
  ]) {
    assert.ok(help.includes(token), `Help missing: ${token}`);
  }

  const aiRes = spawnSync(process.execPath, [cliPath, "ai", "--json"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(aiRes.status, 0);
  const aiJson = JSON.parse(aiRes.stdout);
  assert.equal(typeof aiJson.enabled, "boolean");
  assert.equal(typeof aiJson.provider, "string");
  assert.equal(typeof aiJson.keyPreview, "string");

  const snapList = spawnSync(
    process.execPath,
    [cliPath, "snapshot", "list", "--json"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(snapList.status, 0);
  const snapJson = JSON.parse(snapList.stdout);
  assert.ok(Array.isArray(snapJson.snapshots));

  const badSnap = spawnSync(process.execPath, [cliPath, "snapshot", "bogus"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(badSnap.status, 1);
  assert.match(badSnap.stderr, /Unknown snapshot action/);

  const badSnapListArg = spawnSync(
    process.execPath,
    [cliPath, "snapshot", "list", "unexpected"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(badSnapListArg.status, 1);
  assert.match(badSnapListArg.stderr, /does not take a snapshot name/);

  const docRes = spawnSync(process.execPath, [cliPath, "doctor", "--json"], {
    cwd: root,
    encoding: "utf8",
  });
  const docJson = JSON.parse(docRes.stdout);
  assert.equal(typeof docJson.ok, "boolean");
  assert.ok(Array.isArray(docJson.checks));
  assert.equal(docRes.status, docJson.ok ? 0 : 1);

  const badOpen = spawnSync(process.execPath, [cliPath, "open", "bogus"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(badOpen.status, 1);
  assert.match(badOpen.stderr, /Unknown target/);

  const badSim = spawnSync(
    process.execPath,
    [cliPath, "simulate", "bogus", "--json"],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(badSim.status, 1);
  const simJson = JSON.parse(badSim.stdout);
  assert.equal(simJson.ok, false);
  assert.match(simJson.summary, /Unknown event/);

  const missingSim = spawnSync(process.execPath, [cliPath, "simulate"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(missingSim.status, 1);
  assert.match(missingSim.stderr, /Simulation event required/);

  const badCheck = spawnSync(process.execPath, [cliPath, "checks", "bogus"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(badCheck.status, 1);
  assert.match(badCheck.stderr, /Unknown quick check/);

  const missingCheck = spawnSync(process.execPath, [cliPath, "checks"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(missingCheck.status, 1);
  assert.match(missingCheck.stderr, /Quick check ID required/);
});
