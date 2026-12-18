import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { isCancel, log, select, text } from "@clack/prompts";
import { PORTS, WORKSPACE } from "../dev-demo/lib.mjs";

const CLI_REL_PATH = join("packages", "cli", "dist", "kaneo.mjs");
const STRIPPED_KEYS = new Set([
  "DATABASE_URL",
  "QUILLS_MIGRATION_DATABASE_URL",
  "POSTGRES_PASSWORD",
  "PGPASSWORD",
  "PGPASSFILE",
  "AUTH_SECRET",
  "NOTIFICATION_SECRET_ENCRYPTION_KEY",
  "QUILLS_DEMO_PASSWORD",
  "KANEO_API_URL",
  "KANEO_WORKSPACE",
  "KANEO_API_KEY",
  "ALBUS_API_KEY",
]);
const SENSITIVE_KEY_RE = /(?:^PGPASS|DATABASE_URL|POSTGRES_PASSWORD)/i;

const PNPM_CHECKS = [
  ["branding", "Branding check", "branding:check"],
  ["i18n", "i18n check", "i18n:check"],
  ["openapi", "OpenAPI check", "openapi:check"],
  ["openapi-fix", "OpenAPI check & fix", "openapi:check:fix"],
  ["impact", "Verification change impact", "verify:impact"],
  ["golden-paths", "Golden-paths verification", "verify:golden-paths"],
];

export const QUICK_CHECKS = [
  {
    id: "guardrails",
    label: "Guardrails (changed files)",
    hint: "node scripts/guardrails/run.mjs --changed",
    command: process.execPath,
    args: ["scripts/guardrails/run.mjs", "--changed"],
  },
  ...PNPM_CHECKS.map(([id, label, script]) => ({
    id,
    label,
    hint: `corepack pnpm ${script}`,
    command: "corepack",
    args: ["pnpm", script],
  })),
];

const SANDBOX_ACTIONS = [
  ["doctor", "Run albus doctor", "Verify API, auth & workspace context"],
  ["ai-skills", "Run albus ai skills list", "List workspace AI skills"],
  ["ai-evals", "Run albus ai evals list", "List workspace AI evals"],
  ["conversations", "Run albus conversations search", "Search conversations"],
  [
    "shell",
    "Open interactive pre-wired subshell",
    "Spawns $SHELL with ALBUS_*",
  ],
  [
    "checks",
    "Run a Quick Quality Check",
    "Guardrails, branding, i18n, OpenAPI",
  ],
  ["back", "Back", undefined],
].map(([value, label, hint]) =>
  hint ? { value, label, hint } : { value, label },
);

const DIRECT_CLI_ARGS = {
  doctor: ["doctor"],
  "ai-skills": ["ai", "skills", "list"],
  "ai-evals": ["ai", "evals", "list"],
};

export function buildSandboxEnv(options = {}) {
  const {
    apiBaseUrl = `http://127.0.0.1:${PORTS.api}`,
    workspaceId = WORKSPACE,
    apiKey,
    baseEnv = process.env,
  } = options;
  const clean = {};
  for (const [k, v] of Object.entries(baseEnv)) {
    if (!STRIPPED_KEYS.has(k) && !SENSITIVE_KEY_RE.test(k)) clean[k] = v;
  }
  const url = String(apiBaseUrl || `http://127.0.0.1:${PORTS.api}`);
  clean.ALBUS_API_URL = url.replace(/\/$/, "");
  clean.ALBUS_WORKSPACE = workspaceId || WORKSPACE;
  if (typeof apiKey === "string" && apiKey.trim()) {
    clean.ALBUS_API_KEY = apiKey.trim();
  }
  return clean;
}

export function ensureCliBuilt(options = {}) {
  const {
    root = process.cwd(),
    existsFn = existsSync,
    spawnSyncFn = spawnSync,
  } = options;
  const cliEntry = join(root, CLI_REL_PATH);
  if (existsFn(cliEntry)) return { built: false, cliEntry };
  const args = ["pnpm", "--filter", "@kaneo/cli", "build"];
  const r = spawnSyncFn("corepack", args, { cwd: root, stdio: "inherit" });
  if (r?.error)
    throw new Error(`Failed to build @kaneo/cli: ${r.error.message}`);
  if (r?.status !== 0) {
    throw new Error(`Building @kaneo/cli failed (exit ${r?.status ?? 1}).`);
  }
  return { built: true, cliEntry };
}

export function runAlbusCliCommand(options = {}) {
  const {
    root = process.cwd(),
    args = [],
    apiBaseUrl,
    workspaceId = WORKSPACE,
    apiKey,
    baseEnv = process.env,
    existsFn = existsSync,
    spawnSyncFn = spawnSync,
  } = options;
  const { cliEntry } = ensureCliBuilt({ root, existsFn, spawnSyncFn });
  const env = buildSandboxEnv({ apiBaseUrl, workspaceId, apiKey, baseEnv });
  const r = spawnSyncFn(process.execPath, [cliEntry, ...args], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  if (r?.error) throw new Error(`Failed to run Albus CLI: ${r.error.message}`);
  return { status: r?.status ?? 0, cliEntry };
}

export function formatSandboxBanner(options = {}) {
  const {
    apiBaseUrl = `http://127.0.0.1:${PORTS.api}`,
    workspaceId = WORKSPACE,
    hasApiKey = false,
  } = options;
  const keyState = hasApiKey
    ? "(set)"
    : "(unset — run login or export ALBUS_API_KEY)";
  return [
    "",
    "Albus CLI Sandbox Shell",
    `  ALBUS_API_URL   = ${String(apiBaseUrl).replace(/\/$/, "")}`,
    `  ALBUS_WORKSPACE = ${workspaceId}`,
    `  ALBUS_API_KEY   = ${keyState}`,
    "",
    "Example commands:",
    "  node packages/cli/dist/kaneo.mjs doctor",
    "  node packages/cli/dist/kaneo.mjs ai skills list",
    "  node packages/cli/dist/kaneo.mjs conversations search",
    "  node packages/cli/dist/kaneo.mjs docs import --help",
    "",
    "Type `exit` to return to the Albus Local Dev CLI.",
    "",
  ].join("\n");
}

export function launchAlbusSandboxShell(options = {}) {
  const {
    root = process.cwd(),
    apiBaseUrl,
    workspaceId = WORKSPACE,
    apiKey,
    baseEnv = process.env,
    existsFn = existsSync,
    spawnSyncFn = spawnSync,
    logFn = console.log,
  } = options;
  ensureCliBuilt({ root, existsFn, spawnSyncFn });
  const env = buildSandboxEnv({ apiBaseUrl, workspaceId, apiKey, baseEnv });
  const fallback =
    process.platform === "win32" ? baseEnv.COMSPEC || "cmd.exe" : "/bin/sh";
  const shell = baseEnv.SHELL || fallback;
  logFn(
    formatSandboxBanner({
      apiBaseUrl: env.ALBUS_API_URL,
      workspaceId: env.ALBUS_WORKSPACE,
      hasApiKey: Boolean(env.ALBUS_API_KEY),
    }),
  );
  const r = spawnSyncFn(shell, [], { cwd: root, env, stdio: "inherit" });
  if (r?.error)
    throw new Error(`Failed to launch shell (${shell}): ${r.error.message}`);
  return { status: r?.status ?? 0, shell };
}

export function runQuickCheck(checkId, options = {}) {
  const {
    root = process.cwd(),
    env = process.env,
    spawnSyncFn = spawnSync,
  } = options;
  const spec = QUICK_CHECKS.find((entry) => entry.id === checkId);
  if (!spec) {
    const valid = QUICK_CHECKS.map((e) => e.id).join(", ");
    throw new Error(`Unknown quick check "${checkId}". Valid: ${valid}`);
  }
  const r = spawnSyncFn(spec.command, spec.args, {
    cwd: root,
    env,
    stdio: "inherit",
  });
  if (r?.error)
    throw new Error(`Failed to run ${spec.label}: ${r.error.message}`);
  return { id: spec.id, label: spec.label, status: r?.status ?? 0 };
}

export async function promptQuickChecks(options = {}) {
  const { root = process.cwd(), spawnSyncFn = spawnSync } = options;
  const choice = await select({
    message: "Choose a quick quality check to run",
    options: [
      ...QUICK_CHECKS.map(({ id, label, hint }) => ({
        value: id,
        label,
        hint,
      })),
      { value: "back", label: "Back" },
    ],
  });
  if (isCancel(choice) || choice === "back") return null;
  const spec = QUICK_CHECKS.find((entry) => entry.id === choice);
  log.step(`Running ${spec.hint}...`);
  const outcome = runQuickCheck(choice, { root, spawnSyncFn });
  if (outcome.status === 0) log.success(`${spec.label} passed.`);
  else log.error(`${spec.label} exited with code ${outcome.status}.`);
  return outcome;
}

export async function promptAlbusSandbox(options = {}) {
  const {
    root = process.cwd(),
    apiBaseUrl = `http://127.0.0.1:${PORTS.api}`,
    workspaceId = WORKSPACE,
    apiKey,
    spawnSyncFn = spawnSync,
  } = options;
  const shared = { root, apiBaseUrl, workspaceId, apiKey, spawnSyncFn };
  while (true) {
    const action = await select({
      message: "Albus CLI Sandbox",
      options: SANDBOX_ACTIONS,
    });
    if (isCancel(action) || action === "back") return;
    try {
      if (DIRECT_CLI_ARGS[action]) {
        runAlbusCliCommand({ ...shared, args: DIRECT_CLI_ARGS[action] });
      } else if (action === "conversations") {
        const query = await text({
          message: "Optional search query (blank lists recent)",
          placeholder: "billing",
        });
        if (isCancel(query)) continue;
        const q = String(query || "").trim();
        const args = q
          ? ["conversations", "search", "--query", q]
          : ["conversations", "search"];
        runAlbusCliCommand({ ...shared, args });
      } else if (action === "shell") {
        launchAlbusSandboxShell(shared);
      } else if (action === "checks") {
        await promptQuickChecks({ root, spawnSyncFn });
      }
    } catch (error) {
      log.error(error instanceof Error ? error.message : String(error));
    }
  }
}
