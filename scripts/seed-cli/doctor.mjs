import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import semver from "semver";
import { CONTAINER, MAILPIT } from "../dev-demo/docker.mjs";
import { isPortInUse, PORTS } from "../dev-demo/lib.mjs";
import { aiFile } from "../dev-demo/secrets.mjs";
import { WWW_PORT } from "./format.mjs";
import { tryResolveDatabaseConfig } from "./runner.mjs";

export const MIN_NODE_VERSION = "24.22.1";
export const DEV_DEMO_AI_FILE = aiFile;
const LEGACY_DEV_DEMO_AI_FILE = join(
  homedir(),
  ".config/kaneo/dev-demo-ai.env",
);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const ARTIFACTS = [
  ["packages/permissions/dist", "corepack pnpm build:dependencies"],
  ["packages/widget/dist", "corepack pnpm --filter @quills/widget build"],
  ["packages/cli/dist/kaneo.mjs", "corepack pnpm --filter @kaneo/cli build"],
];
const PORT_TARGETS = [
  ["Web", PORTS.web, true],
  ["API", PORTS.api, true],
  ["apps/www", WWW_PORT, false],
  ["Postgres", PORTS.db, true],
  ["Mailpit", PORTS.inbox, true],
];

const mk = (id, label, status, detail, hint = null) => ({
  id,
  label,
  status,
  detail,
  hint,
});
const defaultRunCmd = (cmd, args) =>
  spawnSync(cmd, args, { encoding: "utf8", timeout: 5000 });

function execCheck(runCmd, cmd, args) {
  const r = runCmd(cmd, args);
  const ok = typeof r?.ok === "boolean" ? r.ok : r?.status === 0 && !r?.error;
  return {
    ok,
    out: String(r?.stdout ?? "").trim(),
    err: String(r?.stderr ?? "").trim(),
  };
}

function checkNode(ver) {
  const clean = semver.coerce(String(ver || ""))?.version;
  if (clean && semver.gte(clean, MIN_NODE_VERSION)) {
    return mk("node", "Node.js", "pass", `v${clean}`);
  }
  const detail = `${clean ? `v${clean}` : ver || "unknown"} (<${MIN_NODE_VERSION})`;
  const hint =
    'brew install node@24 && export PATH="/opt/homebrew/opt/node@24/bin:$PATH"';
  return mk("node", "Node.js", "fail", detail, hint);
}

function checkPnpm(runCmd) {
  const r = execCheck(runCmd, "corepack", ["pnpm", "--version"]);
  if (r.ok && r.out) {
    return mk("pnpm", "corepack pnpm", "pass", `v${r.out.replace(/^v/i, "")}`);
  }
  const hint = "corepack enable && corepack prepare pnpm@12.18.0 --activate";
  return mk("pnpm", "corepack pnpm", "fail", r.err || "unavailable", hint);
}

function checkDocker(runCmd) {
  if (!execCheck(runCmd, "docker", ["info"]).ok) {
    return [
      mk("docker", "Docker daemon", "fail", "not running", "Start Docker."),
      mk("containers", "Demo containers", "warn", "skipped", "Start Docker."),
    ];
  }
  const inspect = (name) => {
    const args = ["inspect", "-f", "{{.State.Status}}", name];
    const r = execCheck(runCmd, "docker", args);
    return r.ok && r.out ? r.out : "stopped";
  };
  const [pg, mail] = [inspect(CONTAINER), inspect(MAILPIT)];
  const up = pg === "running" && mail === "running";
  const detail = `${CONTAINER}: ${pg}, ${MAILPIT}: ${mail}`;
  const hint = up ? null : "Run `pnpm dev:cli start` to start containers.";
  return [
    mk("docker", "Docker daemon", "pass", "running"),
    mk("containers", "Demo containers", up ? "pass" : "warn", detail, hint),
  ];
}

async function checkPorts(checkPort) {
  const probed = await Promise.all(
    PORT_TARGETS.map(async ([label, port, core]) => {
      let open = Boolean(await checkPort(port, "127.0.0.1"));
      if (!open && port === WWW_PORT)
        open = Boolean(await checkPort(port, "::1"));
      return { label, port, core, open };
    }),
  );
  const up = probed.filter((t) => t.core).every((t) => t.open);
  const detail = probed
    .map((t) => `${t.label} :${t.port} ${t.open ? "up" : "down"}`)
    .join(", ");
  const hint = up ? null : "Run `pnpm dev:cli start` (or `dev:cli www`).";
  return mk("ports", "Local ports", up ? "pass" : "warn", detail, hint);
}

function checkArtifacts(root, existsFn) {
  const missing = ARTIFACTS.filter(([rel]) => !existsFn(join(root, rel)));
  if (missing.length === 0) {
    return mk(
      "artifacts",
      "Workspace artifacts",
      "pass",
      "permissions, widget, cli",
    );
  }
  const detail = `missing: ${missing.map(([rel]) => rel).join(", ")}`;
  const cmds = [...new Set(missing.map(([, cmd]) => cmd))].join(" && ");
  return mk("artifacts", "Workspace artifacts", "warn", detail, cmds);
}

function isAiFileDisabled(filePath) {
  if (!existsSync(filePath)) return false;
  try {
    return parseEnv(readFileSync(filePath, "utf8")).QUILLS_AI_API_KEY === "";
  } catch {
    return false;
  }
}

function checkAi(env, existsFn, paths = [aiFile, LEGACY_DEV_DEMO_AI_FILE]) {
  const found = paths.find((p) => existsFn(p));
  if (found) {
    const off = isAiFileDisabled(found);
    const detail = `${off ? "disabled" : "present"} (${found})`;
    const hint = off ? "Run `pnpm dev:cli ai` to enable AI." : null;
    return mk("ai-config", "AI config", off ? "warn" : "pass", detail, hint);
  }
  if (env.QUILLS_AI_API_KEY) {
    return mk("ai-config", "AI config", "pass", "set via QUILLS_AI_API_KEY");
  }
  const hint = `Optional: configure AI via \`pnpm dev:cli ai\` (${paths[0]}).`;
  return mk("ai-config", "AI config", "warn", `unset (${paths[0]})`, hint);
}

export async function runDoctorChecks(options = {}) {
  const {
    root = process.cwd(),
    env = process.env,
    checkPort = isPortInUse,
    runCmd = defaultRunCmd,
    nodeVersion = process.versions.node,
    existsFn = existsSync,
    resolveDbConfig = tryResolveDatabaseConfig,
    aiConfigPaths,
  } = options;
  const [ports, db] = await Promise.all([
    checkPorts(checkPort),
    resolveDbConfig({ root, env, isPortOpen: checkPort }),
  ]);
  const dbHint = "Start demo stack or set DATABASE_URL.";
  const dbCheck = db
    ? mk("database", "Local DB config", "pass", `${db.target} (${db.source})`)
    : mk("database", "Local DB config", "warn", "not discovered", dbHint);
  const checks = [
    checkNode(nodeVersion),
    checkPnpm(runCmd),
    ...checkDocker(runCmd),
    ports,
    checkArtifacts(root, existsFn),
    dbCheck,
    checkAi(env, existsFn, aiConfigPaths),
  ];
  const summary = { pass: 0, warn: 0, fail: 0 };
  for (const c of checks) summary[c.status] += 1;
  return { ok: summary.fail === 0, summary, checks };
}

export function formatDoctorReport({ ok, summary, checks }) {
  const { pass, warn, fail } = summary;
  const head = `Status: ${ok ? "OK" : "ISSUES FOUND"} (${pass} pass, ${warn} warn, ${fail} fail)`;
  const lines = [head, ""];
  for (const c of checks) {
    const tag = `[${c.status.toUpperCase()}]`.padEnd(6);
    lines.push(`${tag} ${c.label.padEnd(20)} ${c.detail}`);
    if (c.hint) lines.push(`       -> ${c.hint}`);
  }
  return lines.join("\n");
}

export function assertLocalDatabaseUrl(databaseUrl, env = process.env) {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to run local DB tool when NODE_ENV=production.");
  }
  if (!databaseUrl || typeof databaseUrl !== "string") {
    throw new Error("No local DATABASE_URL found. Start `pnpm dev:cli start`.");
  }
  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("Invalid DATABASE_URL; refusing to launch local DB tool.");
  }
  const host = parsed.hostname.toLowerCase();
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`Refusing non-localhost database host "${host}".`);
  }
  return parsed;
}

export function openDbShell({
  dbConfig,
  env = process.env,
  spawnSyncFn = spawnSync,
} = {}) {
  const parsed = assertLocalDatabaseUrl(dbConfig?.databaseUrl, env);
  const isDemo = dbConfig.source === "dev-demo";
  const psqlEnv = {
    ...env,
    DATABASE_URL: dbConfig.databaseUrl,
    PGHOST: parsed.hostname,
    PGPORT: parsed.port || "5432",
    PGUSER: decodeURIComponent(parsed.username || "postgres"),
    PGPASSWORD: decodeURIComponent(parsed.password || ""),
    PGDATABASE: decodeURIComponent(parsed.pathname.slice(1) || "postgres"),
  };
  const args = ["exec", "-it", CONTAINER, "psql", "-U", "kaneo", "-d", "kaneo"];
  const r = isDemo
    ? spawnSyncFn("docker", args, { stdio: "inherit" })
    : spawnSyncFn("psql", [], { stdio: "inherit", env: psqlEnv });
  if (r?.error) throw new Error(`Failed to open DB shell: ${r.error.message}`);
  return { status: r?.status ?? 0, mode: isDemo ? "docker" : "psql" };
}

export function openDrizzleStudio(options = {}) {
  const {
    root = process.cwd(),
    dbConfig,
    env = process.env,
    spawnSyncFn = spawnSync,
  } = options;
  assertLocalDatabaseUrl(dbConfig?.databaseUrl, env);
  const args = ["pnpm", "--filter", "@kaneo/api", "db:studio"];
  const childEnv = { ...env, DATABASE_URL: dbConfig.databaseUrl };
  const r = spawnSyncFn("corepack", args, {
    cwd: root,
    stdio: "inherit",
    env: childEnv,
  });
  if (r?.error)
    throw new Error(`Failed to launch Drizzle Studio: ${r.error.message}`);
  return { status: r?.status ?? 0 };
}

export function stopDemoContainers({ spawnSyncFn = spawnSync } = {}) {
  const results = [];
  const stopped = [];
  for (const name of [CONTAINER, MAILPIT]) {
    const insArgs = ["inspect", "-f", "{{.State.Status}}", name];
    const ins = spawnSyncFn("docker", insArgs, { encoding: "utf8" });
    const state =
      ins?.status === 0 ? String(ins.stdout ?? "").trim() : "missing";
    if (state !== "running") {
      results.push({ name, action: "already-stopped", state });
      continue;
    }
    const r = spawnSyncFn("docker", ["stop", name], { encoding: "utf8" });
    if (r?.status === 0 && !r.error) {
      stopped.push(name);
      results.push({ name, action: "stopped", state: "exited" });
    } else {
      const detail = r?.error?.message || String(r?.stderr ?? "").trim();
      results.push({ name, action: "error", state, detail });
    }
  }
  return { ok: results.every((e) => e.action !== "error"), stopped, results };
}
