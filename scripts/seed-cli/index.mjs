#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { intro, outro } from "@clack/prompts";
import {
  formatHelp,
  parseCliArgs,
  resolveEffectiveCommand,
  resolveNonInteractiveModules,
  shouldRunInteractive,
} from "./args.mjs";
import { dispatchDxCommand } from "./commands.mjs";
import {
  buildStatusJson,
  buildStatusNote,
  buildSummaryNote,
  formatProgressMessage,
  printNote,
} from "./format.mjs";
import { runRootMenu, runStandaloneSeedWizard, runStartFlow } from "./menu.mjs";
import { resolveDatabaseConfig, runSeed } from "./runner.mjs";
import {
  collectStackStatus,
  probeWwwPort,
  startDemoStack,
  startWwwServer,
} from "./stack.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

async function runNonInteractiveSeed(parsed, modules, dbConfig) {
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

  const wwwRunning = await probeWwwPort();
  console.log(
    buildSummaryNote({
      summary: result.summary,
      events: result.events,
      dbConfig,
      modules,
      wwwRunning,
    }),
  );
}

async function runStatusCommand(parsed, isTTY) {
  const status = await collectStackStatus({ root });
  if (parsed.json) {
    console.log(JSON.stringify(buildStatusJson(status)));
    return;
  }
  const text = buildStatusNote(status);
  if (isTTY) {
    intro("Albus Local Dev CLI");
    printNote(text, "Albus Local Dev Status");
    outro("Done.");
    return;
  }
  console.log(text);
}

async function runStartCommand(parsed, isTTY) {
  const hasExplicitSeedChoice = Boolean(
    parsed.maximal || parsed.preset || parsed.modules,
  );
  const modules = hasExplicitSeedChoice
    ? resolveNonInteractiveModules(parsed)
    : null;
  const status = await collectStackStatus({ root });
  if (status.services.api.running || status.services.web.running) {
    console.log("Demo stack is already running (API :1390 / Web :5190).\n");
    console.log(buildStatusNote(status));
    return;
  }
  const interactiveStart =
    isTTY &&
    !parsed.yes &&
    !parsed.nonInteractive &&
    !hasExplicitSeedChoice &&
    !parsed.www &&
    !parsed.reset;
  if (interactiveStart) {
    intro("Albus Local Dev CLI");
    await runStartFlow({ root });
    outro("Done.");
    return;
  }
  const includeWww = Boolean(parsed.www && !status.services.www.running);
  if (parsed.www && status.services.www.running) {
    console.log("Marketing site is already running at http://localhost:3002");
  }
  await startDemoStack({
    root,
    reset: parsed.reset,
    modules,
    includeWww,
  });
}

async function runWwwCommand() {
  if (await probeWwwPort()) {
    console.log("Marketing site is already running at http://localhost:3002");
    return;
  }
  await startWwwServer({ root });
}

async function main() {
  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(formatHelp());
    return;
  }

  const isTTY = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const command = resolveEffectiveCommand(parsed, isTTY);

  if (command === "menu") {
    if (!isTTY) {
      throw new Error(
        "Interactive menu requires a TTY. Use a subcommand such as `pnpm dev:cli status` or `pnpm dev:cli seed --yes`.",
      );
    }
    await runRootMenu({ root });
    return;
  }

  if (command === "status") {
    await runStatusCommand(parsed, isTTY);
    return;
  }

  if (command === "www") {
    await runWwwCommand();
    return;
  }

  if (command === "start") {
    await runStartCommand(parsed, isTTY);
    return;
  }

  if (await dispatchDxCommand(command, parsed, { root, isTTY })) {
    return;
  }

  const interactive = shouldRunInteractive(parsed, isTTY);
  if (interactive) {
    await runStandaloneSeedWizard({ root, resetDefault: parsed.reset });
    return;
  }

  const modules = resolveNonInteractiveModules(parsed);
  const dbConfig = await resolveDatabaseConfig({ root });
  await runNonInteractiveSeed(parsed, modules, dbConfig);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = error?.code?.startsWith("ERR_PARSE_ARGS") ? 2 : 1;
});
