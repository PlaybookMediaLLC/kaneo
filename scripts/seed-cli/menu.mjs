import {
  cancel,
  confirm,
  intro,
  isCancel,
  log,
  multiselect,
  outro,
  select,
  spinner,
} from "@clack/prompts";
import {
  SEED_MODULES,
  SEED_PRESETS,
  addedDependencies,
  getPreset,
  isMaximalSelection,
  resolveModules,
} from "./catalog.mjs";
import {
  buildStatusNote,
  buildSummaryNote,
  formatProgressMessage,
  formatServiceSummary,
  printNote,
} from "./format.mjs";
import {
  ROOT_MENU_OPTIONS,
  runAiSubmenu,
  runFastResetWithSpinner,
  runOpenOtpSubmenu,
  runOpsSubmenu,
  runSandboxSubmenu,
  runSimulateSubmenu,
} from "./menu-dx.mjs";
import { resolveDatabaseConfig, runSeed } from "./runner.mjs";
import { listSnapshots } from "./snapshot.mjs";
import {
  collectStackStatus,
  probeServices,
  probeWwwPort,
  startDemoStack,
  startWwwServer,
} from "./stack.mjs";

const CANCELLED = Symbol("cancelled");
const FAST_RESET_VALUE = "fast-reset";

async function promptCustomModules() {
  const chosen = await multiselect({
    message: "Select seed modules to run",
    initialValues: SEED_MODULES.map((mod) => mod.value),
    required: true,
    options: SEED_MODULES.map(({ value, label, hint }) => ({
      value,
      label,
      hint,
    })),
  });
  if (isCancel(chosen)) return CANCELLED;

  const resolved = resolveModules(chosen);
  const autoAdded = addedDependencies(chosen, resolved);
  if (autoAdded.length > 0) {
    log.info(`Auto-included required base module(s): ${autoAdded.join(", ")}`);
  }
  return resolved;
}

export async function promptForModules({ allowFastReset = false, root } = {}) {
  const options = [];
  if (allowFastReset) {
    const hasMax = root
      ? listSnapshots({ root }).some((s) => s.name === "maximal" && s.current)
      : false;
    options.push({
      value: FAST_RESET_VALUE,
      label: "Fast reset from maximal snapshot (<1s)",
      hint: hasMax
        ? "Instant restore from cached maximal snapshot"
        : "Seeds maximally once & caches snapshot for <1s resets",
    });
  }
  for (const { value, label, hint } of SEED_PRESETS) {
    options.push({ value, label, hint });
  }
  const presetChoice = await select({
    message: "Choose a workspace seed preset",
    initialValue: allowFastReset ? FAST_RESET_VALUE : "maximal",
    options,
  });
  if (isCancel(presetChoice)) return CANCELLED;
  if (presetChoice === FAST_RESET_VALUE) return FAST_RESET_VALUE;
  if (presetChoice !== "custom") {
    return resolveModules(getPreset(presetChoice).modules);
  }
  return promptCustomModules();
}

async function runSeedWithSpinner({ root, modules, reset, dbConfig, title }) {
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
    const wwwRunning = await probeWwwPort();
    printNote(
      buildSummaryNote({
        summary: result.summary,
        events: result.events,
        dbConfig,
        modules,
        wwwRunning,
      }),
      title,
    );
    return modules;
  } catch (error) {
    spin.error("Workspace seeding failed.");
    throw error;
  }
}

async function promptAndSeed({ root, dbConfig, resetDefault = false }) {
  log.info(`Database target: ${dbConfig.target} (via ${dbConfig.source})`);
  const selection = await promptForModules({ allowFastReset: true, root });
  if (selection === CANCELLED) return CANCELLED;
  if (selection === FAST_RESET_VALUE) {
    return runFastResetWithSpinner({ root, dbConfig });
  }
  const reset = await confirm({
    message: "Reset existing demo workspace before seeding?",
    initialValue: resetDefault,
  });
  if (isCancel(reset)) return CANCELLED;
  return runSeedWithSpinner({
    root,
    modules: selection,
    reset,
    dbConfig,
    title: "Seed Summary",
  });
}

export async function runStandaloneSeedWizard({ root, resetDefault = false }) {
  const dbConfig = await resolveDatabaseConfig({ root });
  intro("Albus Workspace Seeder");
  const outcome = await promptAndSeed({ root, dbConfig, resetDefault });
  if (outcome === CANCELLED) {
    cancel("Workspace seeding cancelled.");
    return;
  }
  outro(
    isMaximalSelection(outcome)
      ? "Workspace seeded maximally!"
      : "Workspace seeded successfully!",
  );
}

async function offerStartWhenNoDatabase({ root, initialReset = false }) {
  log.warn(
    "No local database is reachable yet (Demo Postgres :54480 / .env DATABASE_URL).",
  );
  const shouldStart = await confirm({
    message: "Jump to 'Start demo stack & seed' now?",
    initialValue: true,
  });
  if (!isCancel(shouldStart) && shouldStart) {
    await runStartFlow({ root, initialReset });
  }
}

async function runMenuSeedFlow({ root }) {
  const status = await collectStackStatus({ root });
  if (!status.dbConfig) {
    await offerStartWhenNoDatabase({ root, initialReset: false });
    return;
  }
  await promptAndSeed({ root, dbConfig: status.dbConfig });
}

async function handleRunningStack({ root, status }) {
  log.warn("Demo stack is already running (API :1390 / Web :5190).");
  printNote(buildStatusNote(status), "Running Stack");
  const options = [
    { value: "seed", label: "Re-seed running workspace" },
    ...(status.services.www.running
      ? []
      : [{ value: "www", label: "Start marketing site (apps/www :3002)" }]),
    { value: "back", label: "Back to main menu" },
  ];
  const next = await select({
    message: "What would you like to do instead?",
    options,
  });
  if (isCancel(next) || next === "back") return;
  if (next === "seed") await runMenuSeedFlow({ root });
  else if (next === "www") await runWwwFlow({ root });
}

export async function runStartFlow({ root, initialReset = false }) {
  const status = await collectStackStatus({ root });
  if (status.services.api.running || status.services.web.running) {
    await handleRunningStack({ root, status });
    return;
  }
  let includeWww = false;
  if (status.services.www.running) {
    log.info("Marketing site is already running at http://localhost:3002.");
  } else {
    const answer = await confirm({
      message: "Include marketing site (apps/www on :3002)?",
      initialValue: true,
    });
    if (isCancel(answer)) return;
    includeWww = answer;
  }
  const modules = await promptForModules();
  if (modules === CANCELLED || modules === FAST_RESET_VALUE) return;
  const reset = await confirm({
    message: "Reset existing demo database first?",
    initialValue: initialReset,
  });
  if (isCancel(reset)) return;
  log.step(
    includeWww
      ? "Starting demo stack + marketing site (press Ctrl+C to stop)..."
      : "Starting demo stack (press Ctrl+C to stop)...",
  );
  await startDemoStack({ root, reset, modules, includeWww });
}

async function runWwwFlow({ root }) {
  if (await probeWwwPort()) {
    log.success("Marketing site is already running at http://localhost:3002");
    return;
  }
  log.step(
    "Starting marketing site (apps/www) on http://localhost:3002 (press Ctrl+C to stop)...",
  );
  await startWwwServer({ root });
}

async function runStatusFlow({ root }) {
  printNote(
    buildStatusNote(await collectStackStatus({ root })),
    "Albus Local Dev Status",
  );
}

export async function runRootMenu({ root }) {
  const handlers = {
    start: () => runStartFlow({ root }),
    seed: () => runMenuSeedFlow({ root }),
    "open-otp": () => runOpenOtpSubmenu({ root }),
    simulate: () => runSimulateSubmenu({ root }),
    ai: () => runAiSubmenu(),
    ops: () => runOpsSubmenu({ root }),
    sandbox: () => runSandboxSubmenu({ root }),
    www: () => runWwwFlow({ root }),
    status: () => runStatusFlow({ root }),
  };

  intro("Albus Local Dev CLI");
  while (true) {
    log.info(formatServiceSummary(await probeServices()));
    const action = await select({
      message: "What would you like to do?",
      options: ROOT_MENU_OPTIONS,
    });
    if (isCancel(action) || action === "exit") {
      outro("Done.");
      return;
    }
    try {
      await handlers[action]?.();
    } catch (error) {
      log.error(error instanceof Error ? error.message : String(error));
    }
  }
}
