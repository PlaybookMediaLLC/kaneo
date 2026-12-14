import { parseArgs } from "node:util";
import {
  SEED_PRESETS,
  VALID_MODULE_NAMES,
  getPreset,
  resolveModules,
} from "./catalog.mjs";

const CLI_OPTIONS = {
  yes: { type: "boolean", short: "y", default: false },
  "non-interactive": { type: "boolean", default: false },
  maximal: { type: "boolean", default: false },
  all: { type: "boolean", default: false },
  reset: { type: "boolean", default: false },
  json: { type: "boolean", default: false },
  help: { type: "boolean", short: "h", default: false },
  preset: { type: "string" },
  modules: { type: "string" },
};

export function formatHelp() {
  const presets = SEED_PRESETS.filter((preset) => preset.modules)
    .map((preset) => `  - ${preset.value}: ${preset.hint}`)
    .join("\n");
  return [
    "Albus Workspace Seeder (pnpm dev:seed)",
    "",
    "Usage:",
    "  pnpm dev:seed [options]",
    "",
    "Options:",
    "  -y, --yes              Run non-interactively without prompts",
    "  --non-interactive      Run non-interactively without prompts",
    "  --maximal, --all       Seed all 6 modules (default in non-interactive mode)",
    "  --preset <name>        Seed a named preset (maximal, ai-ops, support-content)",
    "  --modules <csv>        Comma-separated modules to seed (dependencies auto-added)",
    "  --reset                Wipe and recreate the demo workspace before seeding",
    "  --json                 Emit machine-readable JSON summary (non-interactive)",
    "  -h, --help             Show this help text",
    "",
    `Valid modules: ${VALID_MODULE_NAMES.join(", ")}`,
    "",
    "Presets:",
    presets,
  ].join("\n");
}

function normalizeArgv(argv) {
  return argv[0] === "--" ? argv.slice(1) : argv;
}

export function parseCliArgs(argv) {
  const { values, positionals } = parseArgs({
    args: normalizeArgv(argv),
    options: CLI_OPTIONS,
    allowPositionals: true,
    strict: true,
  });
  if (positionals.length > 0) {
    throw new Error(`Unexpected positional argument: ${positionals[0]}`);
  }
  const maximal = Boolean(values.maximal || values.all);
  if (maximal && values.modules) {
    throw new Error("Cannot combine --maximal/--all with --modules");
  }
  if (values.preset && values.modules) {
    throw new Error("Cannot combine --preset with --modules");
  }
  if (maximal && values.preset) {
    throw new Error("Cannot combine --maximal/--all with --preset");
  }
  return {
    yes: Boolean(values.yes),
    nonInteractive: Boolean(values["non-interactive"]),
    maximal,
    reset: Boolean(values.reset),
    json: Boolean(values.json),
    help: Boolean(values.help),
    preset: values.preset ?? null,
    modules: values.modules ?? null,
  };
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
