import { parseArgs } from "node:util";
import {
  SEED_PRESETS,
  VALID_MODULE_NAMES,
  getPreset,
  resolveModules,
} from "./catalog.mjs";

export const VALID_COMMANDS = [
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
];

const MAX_EXTRA_POSITIONALS = {
  open: 1,
  simulate: 1,
  snapshot: 2,
  checks: 1,
};

const JSON_COMMANDS = new Set([
  "seed",
  "status",
  "otp",
  "simulate",
  "ai",
  "snapshot",
  "doctor",
]);

const FLAG_COMMAND_RULES = [
  ["www", "--www", new Set(["start"]), true],
  ["json", "--json", JSON_COMMANDS, true],
  ["watch", "--watch", new Set(["otp"]), false],
  ["message", "--message", new Set(["simulate"]), false],
  ["setup-test-secret", "--setup-test-secret", new Set(["simulate"]), false],
  ["force", "--force", new Set(["snapshot"]), false],
];

const CLI_OPTIONS = {
  yes: { type: "boolean", short: "y", default: false },
  "non-interactive": { type: "boolean", default: false },
  maximal: { type: "boolean", default: false },
  all: { type: "boolean", default: false },
  reset: { type: "boolean", default: false },
  www: { type: "boolean", default: false },
  json: { type: "boolean", default: false },
  help: { type: "boolean", short: "h", default: false },
  preset: { type: "string" },
  modules: { type: "string" },
  watch: { type: "boolean", default: false },
  copy: { type: "boolean", default: true },
  message: { type: "string" },
  "setup-test-secret": { type: "boolean", default: false },
  force: { type: "boolean", default: false },
};

export function formatHelp() {
  const presets = SEED_PRESETS.filter((preset) => preset.modules)
    .map((preset) => `  - ${preset.value}: ${preset.hint}`)
    .join("\n");
  return [
    "Albus Local Dev CLI (pnpm dev:cli)",
    "",
    "Usage:",
    "  pnpm dev:cli [command] [args...] [options]",
    "  pnpm dev:seed [options]",
    "",
    "Commands:",
    "  menu                          Open the interactive local dev menu (default in TTY)",
    "  start                         Start demo stack (Postgres, Mailpit, API, Web + optional www)",
    "  seed                          Seed or re-seed the demo workspace",
    "  status                        Show live service status, clickable URLs & demo credentials",
    "  www                           Start the marketing site (apps/www on :3002)",
    "  open [target]                 Open a local screen in your browser (13 targets)",
    "  otp                           Fetch & copy latest Mailpit OTP or magic link",
    "  simulate [event]              Simulate inbound email, conversation, channel, or billing event",
    "  ai                            Configure local AI provider / BYOK (or --json for status)",
    "  snapshot [action] [name]      DB snapshots: save, restore, list, or fast-reset (<1s)",
    "  doctor                        Run local environment preflight checks",
    "  psql                          Open an interactive psql shell against the local database",
    "  studio                        Launch Drizzle Studio against the local database",
    "  sandbox                       Open pre-wired Albus CLI sandbox menu or subshell",
    "  checks [checkId]              Run a quick quality check (guardrails, branding, i18n, openapi...)",
    "",
    "Options:",
    "  -y, --yes                     Run non-interactively without prompts",
    "  --non-interactive             Run non-interactively without prompts",
    "  --maximal, --all              Seed all 6 modules (default in non-interactive mode)",
    "  --preset <name>               Seed a named preset (maximal, ai-ops, support-content)",
    "  --modules <csv>               Comma-separated modules to seed (dependencies auto-added)",
    "  --reset                       Wipe and recreate the demo workspace before seeding",
    "  --www                         Also start marketing site (apps/www on :3002) with `start`",
    "  --watch                       Poll Mailpit for incoming OTPs (`otp`)",
    "  --no-copy                     Do not copy OTP/link to clipboard (`otp`)",
    "  --message <text>              Custom message body (`simulate`)",
    "  --setup-test-secret           Seal local test webhook secret before sending (`simulate`)",
    "  --force                       Restore a stale snapshot despite schema drift (`snapshot`)",
    "  --json                        Emit machine-readable JSON (seed, status, otp, simulate, ai, snapshot, doctor)",
    "  -h, --help                    Show this help text",
    "",
    `Valid modules: ${VALID_MODULE_NAMES.join(", ")}`,
    "",
    "Presets:",
    presets,
  ].join("\n");
}

function normalizeArgv(argv) {
  const trimmed = argv[0] === "--" ? argv.slice(1) : argv;
  if (
    trimmed.length >= 2 &&
    VALID_COMMANDS.includes(trimmed[0]) &&
    trimmed[1] === "--"
  ) {
    return [trimmed[0], ...trimmed.slice(2)];
  }
  return trimmed;
}

function parsePositionals(positionals) {
  if (positionals.length === 0) {
    return { command: null, arg1: null, arg2: null, args: [] };
  }
  const command = positionals[0];
  if (!VALID_COMMANDS.includes(command)) {
    throw new Error(
      `Unexpected positional argument: ${command} (expected one of: ${VALID_COMMANDS.join(", ")})`,
    );
  }
  const extra = positionals.slice(1);
  const maxExtra = MAX_EXTRA_POSITIONALS[command] ?? 0;
  if (extra.length > maxExtra) {
    throw new Error(`Unexpected positional argument: ${extra[maxExtra]}`);
  }
  return {
    command,
    arg1: extra[0] ?? null,
    arg2: extra[1] ?? null,
    args: extra,
  };
}

function validateSeedConflicts(values, maximal) {
  if (maximal && values.modules) {
    throw new Error("Cannot combine --maximal/--all with --modules");
  }
  if (values.preset && values.modules) {
    throw new Error("Cannot combine --preset with --modules");
  }
  if (maximal && values.preset) {
    throw new Error("Cannot combine --maximal/--all with --preset");
  }
}

function validateFlagCommands(command, values) {
  for (const [key, flag, allowed, allowBare] of FLAG_COMMAND_RULES) {
    if (!values[key]) continue;
    if (command && !allowed.has(command)) {
      throw new Error(`Cannot use ${flag} with "${command}"`);
    }
    if (!command && !allowBare) {
      throw new Error(
        `Flag ${flag} requires the "${[...allowed][0]}" subcommand`,
      );
    }
  }
  if (values.copy === false && command !== "otp") {
    throw new Error(
      command
        ? `Cannot use --no-copy with "${command}"`
        : 'Flag --no-copy requires the "otp" subcommand',
    );
  }
}

export function parseCliArgs(argv) {
  const { values, positionals } = parseArgs({
    args: normalizeArgv(argv),
    options: CLI_OPTIONS,
    allowPositionals: true,
    allowNegative: true,
    strict: true,
  });
  const { command, arg1, arg2, args } = parsePositionals(positionals);
  const maximal = Boolean(values.maximal || values.all);
  validateSeedConflicts(values, maximal);
  validateFlagCommands(command, values);
  return {
    command,
    arg1,
    arg2,
    args,
    yes: Boolean(values.yes),
    nonInteractive: Boolean(values["non-interactive"]),
    maximal,
    reset: Boolean(values.reset),
    www: Boolean(values.www),
    json: Boolean(values.json),
    help: Boolean(values.help),
    preset: values.preset ?? null,
    modules: values.modules ?? null,
    watch: Boolean(values.watch),
    copy: Boolean(values.copy),
    message: values.message ?? null,
    setupTestSecret: Boolean(values["setup-test-secret"]),
    force: Boolean(values.force),
  };
}

function hasSeedFlags(parsed) {
  return Boolean(
    parsed.yes ||
    parsed.nonInteractive ||
    parsed.json ||
    parsed.maximal ||
    parsed.preset ||
    parsed.modules ||
    parsed.reset,
  );
}

export function resolveEffectiveCommand(parsed, isTTY) {
  if (parsed.command) return parsed.command;
  if (parsed.www) return "start";
  if (hasSeedFlags(parsed) || !isTTY) return "seed";
  return "menu";
}

export function shouldRunInteractive(parsed, isTTY) {
  if (!isTTY) return false;
  if (parsed.yes || parsed.nonInteractive || parsed.json) return false;
  if (parsed.maximal || parsed.preset || parsed.modules) return false;
  return true;
}

export function resolveNonInteractiveModules(parsed) {
  if (parsed.modules) return resolveModules(parsed.modules);
  if (parsed.preset) return resolveModules(getPreset(parsed.preset).modules);
  return [...VALID_MODULE_NAMES];
}
