import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { isPortInUse, PORTS } from "../dev-demo/lib.mjs";
import { isMaximalSelection } from "./catalog.mjs";
import { WWW_PORT } from "./format.mjs";
import {
  CACHE_DEMO_DB_PORT,
  readLocalCredentials,
  tryResolveDatabaseConfig,
} from "./runner.mjs";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function probeWwwPort(isPortOpen = isPortInUse) {
  const [v4, v6] = await Promise.all([
    isPortOpen(WWW_PORT, "127.0.0.1"),
    isPortOpen(WWW_PORT, "::1"),
  ]);
  return Boolean(v4 || v6);
}

export async function probeServices({ isPortOpen = isPortInUse } = {}) {
  const [web, api, www, mailpit, dbPrimary, dbCache] = await Promise.all([
    isPortOpen(PORTS.web, "127.0.0.1"),
    isPortOpen(PORTS.api, "127.0.0.1"),
    probeWwwPort(isPortOpen),
    isPortOpen(PORTS.inbox, "127.0.0.1"),
    isPortOpen(PORTS.db, "127.0.0.1"),
    isPortOpen(CACHE_DEMO_DB_PORT, "127.0.0.1"),
  ]);
  const dbPort = dbPrimary ? PORTS.db : dbCache ? CACHE_DEMO_DB_PORT : PORTS.db;
  return {
    web: { name: "Web App", port: PORTS.web, running: Boolean(web) },
    api: { name: "API Server", port: PORTS.api, running: Boolean(api) },
    www: { name: "Marketing (apps/www)", port: WWW_PORT, running: www },
    mailpit: { name: "Mailpit", port: PORTS.inbox, running: Boolean(mailpit) },
    db: {
      name: "Demo Postgres",
      port: dbPort,
      running: Boolean(dbPrimary || dbCache),
    },
  };
}

export async function collectStackStatus({
  root,
  env = process.env,
  isPortOpen = isPortInUse,
}) {
  const [services, dbConfig] = await Promise.all([
    probeServices({ isPortOpen }),
    tryResolveDatabaseConfig({ root, env, isPortOpen }),
  ]);
  const creds = readLocalCredentials({ root, env });
  return {
    services,
    dbConfig,
    demoPassword: dbConfig?.demoPassword || creds.demoPassword,
    secretsPath: dbConfig?.secretsPath || creds.secretsPath,
  };
}

export function buildDevDemoSpec({ root, reset = false, modules = null }) {
  const args = [resolve(root, "scripts/dev-demo/index.mjs")];
  if (reset) args.push("--reset");
  if (modules && modules.length > 0 && !isMaximalSelection(modules)) {
    args.push(`--modules=${modules.join(",")}`);
  }
  return {
    name: "demo",
    command: process.execPath,
    args,
    prefixOutput: false,
  };
}

export function buildWwwSpec() {
  return {
    name: "www",
    command: "corepack",
    args: ["pnpm", "--filter", "@kaneo/www", "dev"],
    prefixOutput: true,
  };
}

function signalChildGroup(child, signal) {
  if (!child.pid) return false;
  try {
    process.kill(-child.pid, signal);
    return true;
  } catch {
    try {
      return child.kill(signal);
    } catch {
      return false;
    }
  }
}

async function stopChildren(children) {
  for (const child of children) signalChildGroup(child, "SIGTERM");
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!children.some((child) => signalChildGroup(child, 0))) return;
    await sleep(250);
  }
  for (const child of children) signalChildGroup(child, "SIGKILL");
}

function attachStreamOutput(child, spec) {
  const writeOut = (line) =>
    console.log(spec.prefixOutput ? `[${spec.name}] ${line}` : line);
  const writeErr = (line) =>
    console.error(spec.prefixOutput ? `[${spec.name}] ${line}` : line);
  if (child.stdout)
    createInterface({ input: child.stdout }).on("line", writeOut);
  if (child.stderr)
    createInterface({ input: child.stderr }).on("line", writeErr);
}

export function runManagedProcesses(
  specs,
  { root, env = process.env, spawnFn = spawn },
) {
  return new Promise((resolvePromise, rejectPromise) => {
    const children = [];
    let stopping = false;
    let settled = false;
    let remaining = specs.length;

    const cleanupSignals = () => {
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
    };

    const finish = (outcome, error = null) => {
      if (settled) return;
      settled = true;
      cleanupSignals();
      if (error) rejectPromise(error);
      else resolvePromise(outcome);
    };

    const shutdown = async (outcome, error = null) => {
      if (stopping) return;
      stopping = true;
      await stopChildren(children);
      finish(outcome, error);
    };

    const onSignal = () => {
      void shutdown({ exitCode: 0, interrupted: true });
    };

    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);

    for (const spec of specs) {
      const child = spawnFn(spec.command, spec.args, {
        cwd: root,
        env,
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      attachStreamOutput(child, spec);
      children.push(child);

      child.once("error", (error) => {
        void shutdown(
          null,
          new Error(`Failed to start ${spec.name}: ${error.message}`),
        );
      });

      child.once("exit", (code, signal) => {
        remaining -= 1;
        if (stopping) return;
        if (code && code !== 0) {
          void shutdown(
            null,
            new Error(`${spec.name} exited with code ${code}`),
          );
          return;
        }
        if (signal) {
          void shutdown(
            null,
            new Error(`${spec.name} terminated by signal ${signal}`),
          );
          return;
        }
        if (remaining === 0) finish({ exitCode: 0, interrupted: false });
      });
    }
  });
}

export function startDemoStack({
  root,
  reset = false,
  modules = null,
  includeWww = false,
  env = process.env,
}) {
  const specs = [buildDevDemoSpec({ root, reset, modules })];
  if (includeWww) specs.push(buildWwwSpec());
  return runManagedProcesses(specs, { root, env });
}

export function startWwwServer({ root, env = process.env }) {
  return runManagedProcesses([buildWwwSpec()], { root, env });
}
