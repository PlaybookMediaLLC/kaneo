import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aiFile } from "../dev-demo/secrets.mjs";
import {
  QUICK_CHECKS,
  buildSandboxEnv,
  ensureCliBuilt,
  formatSandboxBanner,
  launchAlbusSandboxShell,
  runAlbusCliCommand,
  runQuickCheck,
} from "./albus-sandbox.mjs";
import {
  DEV_DEMO_AI_FILE,
  assertLocalDatabaseUrl,
  formatDoctorReport,
  openDbShell,
  openDrizzleStudio,
  runDoctorChecks,
  stopDemoContainers,
} from "./doctor.mjs";

describe("doctor.mjs", () => {
  it("reports all checks passing in a healthy local environment", async () => {
    const runCmd = (cmd, args) => {
      if (cmd === "corepack")
        return { ok: true, stdout: "12.18.0", stderr: "" };
      if (cmd === "docker" && args[0] === "info")
        return { ok: true, stdout: "ok", stderr: "" };
      if (cmd === "docker" && args[0] === "inspect")
        return { ok: true, stdout: "running", stderr: "" };
      return { ok: false, stdout: "", stderr: "unexpected" };
    };
    const checkedPaths = [];
    const report = await runDoctorChecks({
      root: "/repo",
      env: {},
      nodeVersion: "24.22.1",
      checkPort: async () => true,
      runCmd,
      existsFn: (p) => {
        checkedPaths.push(p);
        return true;
      },
      resolveDbConfig: async () => ({
        target: "127.0.0.1:54480/kaneo",
        source: "dev-demo",
      }),
      aiConfigPaths: ["/mock/.config/kaneo/quills-ai.env"],
    });

    assert.equal(DEV_DEMO_AI_FILE, aiFile);
    assert.equal(report.ok, true);
    assert.deepEqual(report.summary, { pass: 8, warn: 0, fail: 0 });
    assert.equal(report.checks.length, 8);
    assert.ok(checkedPaths.includes("/repo/packages/permissions/dist"));
    assert.ok(!checkedPaths.includes("/repo/packages/libs/dist"));

    const artifactsCheck = report.checks.find((c) => c.id === "artifacts");
    assert.equal(artifactsCheck.detail, "permissions, widget, cli");

    const formatted = formatDoctorReport(report);
    assert.match(formatted, /Status: OK \(8 pass, 0 warn, 0 fail\)/);
    assert.match(formatted, /\[PASS\] Node\.js/);
    assert.match(formatted, /127\.0\.0\.1:54480\/kaneo \(dev-demo\)/);
  });

  it("flags outdated Node.js, stopped Docker, missing artifacts, and unset AI config with hints", async () => {
    const runCmd = (cmd) => {
      if (cmd === "corepack")
        return { ok: false, stdout: "", stderr: "not found" };
      return { ok: false, stdout: "", stderr: "cannot connect" };
    };
    const report = await runDoctorChecks({
      root: "/repo",
      env: {},
      nodeVersion: "22.14.0",
      checkPort: async () => false,
      runCmd,
      existsFn: () => false,
      resolveDbConfig: async () => null,
    });

    assert.equal(report.ok, false);
    assert.equal(report.summary.fail, 3);
    assert.equal(report.summary.warn, 5);
    assert.equal(report.summary.pass, 0);

    const byId = Object.fromEntries(report.checks.map((c) => [c.id, c]));
    assert.equal(byId.node.status, "fail");
    assert.match(byId.node.hint, /node@24/);
    assert.equal(byId.pnpm.status, "fail");
    assert.equal(byId.docker.status, "fail");
    assert.equal(byId.containers.status, "warn");
    assert.equal(byId.ports.status, "warn");
    assert.equal(byId.artifacts.status, "warn");
    assert.match(byId.artifacts.detail, /packages\/permissions\/dist/);
    assert.doesNotMatch(byId.artifacts.detail, /packages\/libs\/dist/);
    assert.match(byId.artifacts.hint, /build:dependencies/);
    assert.match(byId.artifacts.hint, /@quills\/widget build/);
    assert.match(byId.artifacts.hint, /@kaneo\/cli build/);
    assert.equal(byId.database.status, "warn");
    assert.equal(byId["ai-config"].status, "warn");
    assert.match(byId["ai-config"].detail, /quills-ai\.env/);
    assert.match(byId["ai-config"].hint, /pnpm dev:cli ai/);
    assert.match(byId["ai-config"].hint, /quills-ai\.env/);

    const formatted = formatDoctorReport(report);
    assert.match(formatted, /Status: ISSUES FOUND/);
    assert.match(formatted, /-> .*node@24/);
  });

  it("accepts Node 26.x and recognizes QUILLS_AI_API_KEY env fallback", async () => {
    const report = await runDoctorChecks({
      root: "/repo",
      env: { QUILLS_AI_API_KEY: "sk-test" },
      nodeVersion: "v26.12.1",
      checkPort: async (port) => port !== 3002,
      runCmd: () => ({ ok: true, stdout: "running", stderr: "" }),
      existsFn: (p) => !p.endsWith(".env"),
      resolveDbConfig: async () => ({
        target: "localhost:5432/kaneo",
        source: ".env",
      }),
      aiConfigPaths: ["/nonexistent/quills-ai.env"],
    });

    assert.equal(report.ok, true);
    const aiCheck = report.checks.find((c) => c.id === "ai-config");
    assert.equal(aiCheck.status, "pass");
    assert.match(aiCheck.detail, /QUILLS_AI_API_KEY/);
  });

  it("enforces strict localhost & non-production guards on DB tools", () => {
    assert.throws(
      () =>
        assertLocalDatabaseUrl(
          "postgresql://kaneo:pass@127.0.0.1:54480/kaneo",
          {
            NODE_ENV: "production",
          },
        ),
      /NODE_ENV=production/,
    );
    assert.throws(
      () =>
        assertLocalDatabaseUrl(
          "postgresql://kaneo:supersecret@db.prod.example.com:5432/kaneo",
          {
            NODE_ENV: "development",
          },
        ),
      (err) => {
        assert.match(
          err.message,
          /non-localhost database host "db\.prod\.example\.com"/,
        );
        assert.doesNotMatch(err.message, /supersecret/);
        return true;
      },
    );
    assert.throws(
      () => assertLocalDatabaseUrl("", {}),
      /No local DATABASE_URL/,
    );
    assert.throws(
      () => assertLocalDatabaseUrl("not-a-url", {}),
      /Invalid DATABASE_URL/,
    );
    assert.doesNotThrow(() =>
      assertLocalDatabaseUrl("postgresql://kaneo:pw@localhost:5432/kaneo", {}),
    );
  });

  it("opens docker psql for dev-demo DB and local psql for .env DB", () => {
    const calls = [];
    const spawnSyncFn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return { status: 0 };
    };

    const demoOutcome = openDbShell({
      dbConfig: {
        source: "dev-demo",
        databaseUrl: "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
      },
      env: { NODE_ENV: "development" },
      spawnSyncFn,
    });
    assert.deepEqual(demoOutcome, { status: 0, mode: "docker" });
    assert.equal(calls[0].cmd, "docker");
    assert.deepEqual(calls[0].args, [
      "exec",
      "-it",
      "kaneo-demo-postgres",
      "psql",
      "-U",
      "kaneo",
      "-d",
      "kaneo",
    ]);
    assert.equal(calls[0].opts.stdio, "inherit");

    const localOutcome = openDbShell({
      dbConfig: {
        source: ".env",
        databaseUrl: "postgresql://devuser:pw%21@localhost:5433/mydb",
      },
      env: { NODE_ENV: "development" },
      spawnSyncFn,
    });
    assert.deepEqual(localOutcome, { status: 0, mode: "psql" });
    assert.equal(calls[1].cmd, "psql");
    assert.deepEqual(calls[1].args, []);
    assert.equal(calls[1].opts.stdio, "inherit");
    assert.equal(
      calls[1].opts.env.DATABASE_URL,
      "postgresql://devuser:pw%21@localhost:5433/mydb",
    );
    assert.equal(calls[1].opts.env.PGHOST, "localhost");
    assert.equal(calls[1].opts.env.PGPORT, "5433");
    assert.equal(calls[1].opts.env.PGUSER, "devuser");
    assert.equal(calls[1].opts.env.PGPASSWORD, "pw!");
    assert.equal(calls[1].opts.env.PGDATABASE, "mydb");
  });

  it("launches Drizzle Studio via @kaneo/api db:studio with localhost guard", () => {
    const calls = [];
    const outcome = openDrizzleStudio({
      root: "/repo",
      dbConfig: {
        source: "dev-demo",
        databaseUrl: "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
      },
      env: { PATH: "/usr/bin" },
      spawnSyncFn: (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
        return { status: 0 };
      },
    });
    assert.deepEqual(outcome, { status: 0 });
    assert.equal(calls[0].cmd, "corepack");
    assert.deepEqual(calls[0].args, [
      "pnpm",
      "--filter",
      "@kaneo/api",
      "db:studio",
    ]);
    assert.equal(calls[0].opts.cwd, "/repo");
    assert.equal(calls[0].opts.stdio, "inherit");
    assert.equal(
      calls[0].opts.env.DATABASE_URL,
      "postgresql://kaneo:secret@127.0.0.1:54480/kaneo",
    );
  });

  it("stops only running demo containers and never touches stopped ones", () => {
    const calls = [];
    const spawnSyncFn = (cmd, args) => {
      calls.push([cmd, ...args]);
      if (args[0] === "inspect" && args[3] === "kaneo-demo-postgres") {
        return { status: 0, stdout: "running\n" };
      }
      if (args[0] === "inspect" && args[3] === "kaneo-demo-mailpit") {
        return { status: 0, stdout: "exited\n" };
      }
      if (args[0] === "stop")
        return { status: 0, stdout: "kaneo-demo-postgres\n" };
      return { status: 1, stderr: "unexpected" };
    };

    const res = stopDemoContainers({ spawnSyncFn });
    assert.equal(res.ok, true);
    assert.deepEqual(res.stopped, ["kaneo-demo-postgres"]);
    assert.equal(res.results[0].action, "stopped");
    assert.equal(res.results[1].action, "already-stopped");
    assert.equal(calls.filter((c) => c[1] === "stop").length, 1);
  });
});

describe("albus-sandbox.mjs", () => {
  it("exposes all 7 safe QUICK_CHECKS with exact commands", () => {
    const ids = QUICK_CHECKS.map((check) => check.id);
    assert.deepEqual(ids, [
      "guardrails",
      "branding",
      "i18n",
      "openapi",
      "openapi-fix",
      "impact",
      "golden-paths",
    ]);
  });

  it("builds a clean ALBUS_* sandbox env without leaking DB passwords or secrets", () => {
    const env = buildSandboxEnv({
      apiBaseUrl: "http://127.0.0.1:1390/",
      workspaceId: "quills_portal_demo",
      apiKey: "ak_local_123",
      baseEnv: {
        PATH: "/opt/bin",
        SHELL: "/bin/zsh",
        DATABASE_URL: "postgresql://kaneo:supersecret@127.0.0.1:54480/kaneo",
        QUILLS_MIGRATION_DATABASE_URL:
          "postgresql://kaneo:supersecret@127.0.0.1:54480/kaneo",
        POSTGRES_PASSWORD: "supersecret",
        PGPASSWORD: "supersecret",
        AUTH_SECRET: "auth-secret",
        NOTIFICATION_SECRET_ENCRYPTION_KEY: "enc-key",
        QUILLS_DEMO_PASSWORD: "demo-password",
        KANEO_API_URL: "https://other.example.com",
        KANEO_WORKSPACE: "other_ws",
        KANEO_API_KEY: "leaked_key",
      },
    });

    assert.equal(env.ALBUS_API_URL, "http://127.0.0.1:1390");
    assert.equal(env.ALBUS_WORKSPACE, "quills_portal_demo");
    assert.equal(env.ALBUS_API_KEY, "ak_local_123");
    assert.equal(env.PATH, "/opt/bin");
    assert.equal(env.DATABASE_URL, undefined);
    assert.equal(env.QUILLS_MIGRATION_DATABASE_URL, undefined);
    assert.equal(env.POSTGRES_PASSWORD, undefined);
    assert.equal(env.PGPASSWORD, undefined);
    assert.equal(env.AUTH_SECRET, undefined);
    assert.equal(env.NOTIFICATION_SECRET_ENCRYPTION_KEY, undefined);
    assert.equal(env.QUILLS_DEMO_PASSWORD, undefined);
    assert.equal(env.KANEO_API_URL, undefined);
    assert.equal(env.KANEO_WORKSPACE, undefined);
    assert.equal(env.KANEO_API_KEY, undefined);

    const noKeyEnv = buildSandboxEnv({
      apiBaseUrl: "http://127.0.0.1:1390",
      workspaceId: "ws1",
      baseEnv: { ALBUS_API_KEY: "stale_key", PATH: "/bin" },
    });
    assert.equal(noKeyEnv.ALBUS_API_KEY, undefined);
  });

  it("ensures @kaneo/cli is built only when dist/kaneo.mjs is missing", () => {
    const calls = [];
    const spawnSyncFn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return { status: 0 };
    };

    const existing = ensureCliBuilt({
      root: "/repo",
      existsFn: () => true,
      spawnSyncFn,
    });
    assert.equal(existing.built, false);
    assert.equal(calls.length, 0);

    const built = ensureCliBuilt({
      root: "/repo",
      existsFn: () => false,
      spawnSyncFn,
    });
    assert.equal(built.built, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].cmd, "corepack");
    assert.deepEqual(calls[0].args, [
      "pnpm",
      "--filter",
      "@kaneo/cli",
      "build",
    ]);
  });

  it("runs Albus CLI commands with ALBUS_* env and stdio inherit", () => {
    const calls = [];
    const res = runAlbusCliCommand({
      root: "/repo",
      args: ["ai", "skills", "list"],
      apiBaseUrl: "http://127.0.0.1:1390",
      workspaceId: "quills_portal_demo",
      baseEnv: {
        PATH: "/bin",
        DATABASE_URL: "postgresql://secret@localhost/db",
      },
      existsFn: () => true,
      spawnSyncFn: (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
        return { status: 0 };
      },
    });
    assert.equal(res.status, 0);
    assert.equal(calls[0].args[0], "/repo/packages/cli/dist/kaneo.mjs");
    assert.deepEqual(calls[0].args.slice(1), ["ai", "skills", "list"]);
    assert.equal(calls[0].opts.stdio, "inherit");
    assert.equal(calls[0].opts.env.ALBUS_API_URL, "http://127.0.0.1:1390");
    assert.equal(calls[0].opts.env.ALBUS_WORKSPACE, "quills_portal_demo");
    assert.equal(calls[0].opts.env.DATABASE_URL, undefined);
  });

  it("launches interactive sandbox shell with banner and clean ALBUS_* env", () => {
    const logs = [];
    const calls = [];
    const res = launchAlbusSandboxShell({
      root: "/repo",
      apiBaseUrl: "http://127.0.0.1:1390",
      workspaceId: "quills_portal_demo",
      apiKey: "ak_demo",
      baseEnv: {
        SHELL: "/bin/zsh",
        DATABASE_URL: "postgresql://kaneo:pw@127.0.0.1:54480/kaneo",
      },
      existsFn: () => true,
      logFn: (msg) => logs.push(msg),
      spawnSyncFn: (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
        return { status: 0 };
      },
    });

    assert.deepEqual(res, { status: 0, shell: "/bin/zsh" });
    assert.equal(calls[0].cmd, "/bin/zsh");
    assert.equal(calls[0].opts.stdio, "inherit");
    assert.equal(calls[0].opts.env.ALBUS_API_KEY, "ak_demo");
    assert.equal(calls[0].opts.env.DATABASE_URL, undefined);

    const banner = logs.join("\n");
    assert.match(banner, /ai skills list/);
    assert.match(banner, /conversations search/);
    assert.match(banner, /docs import/);
    assert.match(banner, /doctor/);
    assert.equal(
      formatSandboxBanner({
        apiBaseUrl: "http://127.0.0.1:1390",
        workspaceId: "ws",
      }).includes("ALBUS_WORKSPACE = ws"),
      true,
    );
  });

  it("runs quick checks via runQuickCheck and rejects unknown IDs", () => {
    const calls = [];
    const res = runQuickCheck("branding", {
      root: "/repo",
      spawnSyncFn: (cmd, args, opts) => {
        calls.push({ cmd, args, opts });
        return { status: 0 };
      },
    });
    assert.deepEqual(res, {
      id: "branding",
      label: "Branding check",
      status: 0,
    });
    assert.equal(calls[0].cmd, "corepack");
    assert.deepEqual(calls[0].args, ["pnpm", "branding:check"]);
    assert.equal(calls[0].opts.stdio, "inherit");

    assert.throws(
      () => runQuickCheck("nonexistent", { root: "/repo" }),
      /Unknown quick check/,
    );
  });
});
