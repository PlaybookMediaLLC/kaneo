#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  cancel,
  confirm,
  intro,
  isCancel,
  log,
  multiselect,
  note,
  outro,
  select,
  spinner,
} from "@clack/prompts";
import {
  formatHelp,
  parseCliArgs,
  resolveNonInteractiveModules,
  shouldRunInteractive,
} from "./args.mjs";
import {
  SEED_MODULES,
  SEED_PRESETS,
  addedDependencies,
  getPreset,
  isMaximalSelection,
  resolveModules,
} from "./catalog.mjs";
import { buildSummaryNote, formatProgressMessage } from "./format.mjs";
import { resolveDatabaseConfig, runSeed } from "./runner.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function abortIfCancelled(value) {
  if (!isCancel(value)) return value;
  cancel("Workspace seeding cancelled.");
  process.exit(0);
}

async function promptForModules() {
  const presetChoice = abortIfCancelled(
    await select({
      message: "Choose a workspace seed preset",
      initialValue: "maximal",
      options: SEED_PRESETS.map((preset) => ({
        value: preset.value,
        label: preset.label,
        hint: preset.hint,
      })),
    }),
  );

  if (presetChoice !== "custom") {
    return resolveModules(getPreset(presetChoice).modules);
  }

  const chosen = abortIfCancelled(
    await multiselect({
      message: "Select seed modules to run",
      initialValues: SEED_MODULES.map((mod) => mod.value),
      required: true,
      options: SEED_MODULES.map((mod) => ({
        value: mod.value,
        label: mod.label,
        hint: mod.hint,
      })),
    }),
  );

  const resolved = resolveModules(chosen);
  const autoAdded = addedDependencies(chosen, resolved);
  if (autoAdded.length > 0) {
    log.info(`Auto-included required base module(s): ${autoAdded.join(", ")}`);
  }
  return resolved;
}

async function runInteractive(parsed, dbConfig) {
  intro("Albus Workspace Seeder");
  log.info(`Database target: ${dbConfig.target} (via ${dbConfig.source})`);

  const modules = await promptForModules();
  const reset = abortIfCancelled(
    await confirm({
      message: "Reset existing demo workspace before seeding?",
      initialValue: parsed.reset,
    }),
  );

  const spin = spinner();
  spin.start(`Seeding ${modules.length} module(s)...`);
  try {
    const result = await runSeed({
      root,
      modules,
      reset,
      dbConfig,
      onProgress: (event) => spin.message(formatProgressMessage(event)),
    });
    spin.stop("Workspace seeding finished.");
    note(
      buildSummaryNote({
        summary: result.summary,
        events: result.events,
        dbConfig,
        modules,
      }),
      "Seed Summary",
    );
    outro(
      isMaximalSelection(modules)
        ? "Workspace seeded maximally!"
        : "Workspace seeded successfully!",
    );
  } catch (error) {
    spin.error("Workspace seeding failed.");
    throw error;
  }
}

async function runNonInteractive(parsed, modules, dbConfig) {
  const result = await runSeed({
    root,
    modules,
    reset: parsed.reset,
    dbConfig,
    onProgress: parsed.json
      ? undefined
      : (event) => console.log(`[seed] ${formatProgressMessage(event)}`),
  });

  if (parsed.json) {
    const payload = result.summary ?? {
      workspaceId: "quills_portal_demo",
      modules,
      counts: {},
    };
    console.log(
      JSON.stringify({
        ...payload,
        databaseTarget: dbConfig.target,
      }),
    );
    return;
  }

  console.log(
    buildSummaryNote({
      summary: result.summary,
      events: result.events,
      dbConfig,
      modules,
    }),
  );
}

async function main() {
  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(formatHelp());
    return;
  }

  const isTTY = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const interactive = shouldRunInteractive(parsed, isTTY);
  const modules = interactive ? null : resolveNonInteractiveModules(parsed);
  const dbConfig = await resolveDatabaseConfig({ root });
  if (interactive) {
    await runInteractive(parsed, dbConfig);
  } else {
    await runNonInteractive(parsed, modules, dbConfig);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = error?.code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
});
