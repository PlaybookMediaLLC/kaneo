import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { VALID_MODULE_NAMES, resolveModules } from "../../seed-cli/catalog.mjs";
import { resolveDatabaseConfig } from "../../seed-cli/runner.mjs";

export function buildSeedCommand(root, options = {}) {
  if (options.maximal && options.modules) {
    throw new Error("Usage: --maximal and --modules cannot be used together");
  }

  if (options.interactive) {
    const args = [resolve(root, "scripts/seed-cli/index.mjs")];
    if (options.reset) args.push("--reset");
    if (options.modules) {
      args.push(`--modules=${resolveModules(options.modules).join(",")}`);
    }
    return { command: process.execPath, args };
  }

  const args = [
    "pnpm",
    "--filter",
    "@kaneo/api",
    "exec",
    "tsx",
    "src/quills/dev/seed-portal.ts",
  ];
  if (options.reset) args.push("--reset");
  if (options.modules) {
    args.push(`--modules=${resolveModules(options.modules).join(",")}`);
  } else if (options.maximal) {
    args.push(`--modules=${VALID_MODULE_NAMES.join(",")}`);
  }
  return { command: "corepack", args };
}

async function resolveSeedEnv(root, env, resolveDbConfig) {
  if (env.DATABASE_URL) return env;
  try {
    const dbConfig = await resolveDbConfig({ root, env });
    return {
      ...env,
      DATABASE_URL: dbConfig.databaseUrl,
      ...(dbConfig.demoPassword && !env.QUILLS_DEMO_PASSWORD
        ? { QUILLS_DEMO_PASSWORD: dbConfig.demoPassword }
        : {}),
    };
  } catch {
    return env;
  }
}

export async function run(
  root,
  _args,
  options = {},
  spawnSyncFn = spawnSync,
  resolveDbConfig = resolveDatabaseConfig,
) {
  const { command, args } = buildSeedCommand(root, options);
  const env = options.interactive
    ? process.env
    : await resolveSeedEnv(root, process.env, resolveDbConfig);
  const result = spawnSyncFn(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: "inherit",
    env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`portal seed failed with exit ${result.status ?? 1}`);
  }
  return [];
}
