import { intro, outro } from "@clack/prompts";
import { promptAiConfig, readAiConfigStatus } from "./ai-config.mjs";
import {
  QUICK_CHECKS,
  launchAlbusSandboxShell,
  promptAlbusSandbox,
  promptQuickChecks,
  runQuickCheck,
} from "./albus-sandbox.mjs";
import { promptOpenInBrowser, runOpenCommand } from "./browser.mjs";
import {
  formatDoctorReport,
  openDbShell,
  openDrizzleStudio,
  runDoctorChecks,
} from "./doctor.mjs";
import {
  buildStatusJson,
  formatProgressMessage,
  printNote,
  resolveApiBaseUrl,
} from "./format.mjs";
import { runOtpCommand } from "./mailpit.mjs";
import { resolveDatabaseConfig } from "./runner.mjs";
import {
  VALID_SIMULATION_EVENTS,
  formatSimulationNote,
  promptSimulator,
  runSimulation,
} from "./simulator.mjs";
import {
  fastResetMaximal,
  listSnapshots,
  promptSnapshotMenu,
  restoreSnapshot,
  saveSnapshot,
} from "./snapshot.mjs";
import { collectStackStatus } from "./stack.mjs";

const VALID_SNAPSHOT_ACTIONS = ["save", "restore", "list", "fast-reset"];

function canPrompt(parsed, isTTY) {
  return Boolean(
    isTTY && !parsed.yes && !parsed.nonInteractive && !parsed.json,
  );
}

function formatAiStatus(status) {
  return [
    `Status:   ${status.enabled ? "enabled" : "disabled"}`,
    `Provider: ${status.provider}`,
    `Base URL: ${status.baseUrl || "(unset)"}`,
    `Model:    ${status.model || "(unset)"}`,
    `Key:      ${status.keyPreview}`,
    `Config:   ${status.filePath}`,
  ].join("\n");
}

function formatSnapshotList(snapshots) {
  if (snapshots.length === 0) return "No snapshots saved yet.";
  return snapshots
    .map(
      (s) =>
        `${s.name.padEnd(16)} ${s.sizeLabel.padEnd(8)} ${s.ageLabel.padEnd(8)} ${s.current ? "current" : "stale"}`,
    )
    .join("\n");
}

async function runOpenSubcommand(parsed, { root, isTTY }) {
  const urls = buildStatusJson(await collectStackStatus({ root })).urls;
  if (parsed.arg1) {
    runOpenCommand({ target: parsed.arg1, urls });
    return;
  }
  if (canPrompt(parsed, isTTY)) {
    intro("Albus Local Dev CLI");
    await promptOpenInBrowser({ urls });
    outro("Done.");
    return;
  }
  runOpenCommand({ target: "inbox", urls });
}

async function runOtpSubcommand(parsed) {
  await runOtpCommand({
    copy: parsed.copy,
    watch: parsed.watch,
    json: parsed.json,
  });
}

async function runSimulateSubcommand(parsed, { root, isTTY }) {
  const status = await collectStackStatus({ root });
  const apiBaseUrl = resolveApiBaseUrl(process.env);
  if (parsed.arg1) {
    const res = await runSimulation(parsed.arg1, {
      root,
      apiBaseUrl,
      dbConfig: status.dbConfig,
      messageText: parsed.message ?? "",
      setupTestSecret: parsed.setupTestSecret,
    });
    if (parsed.json) {
      console.log(JSON.stringify(res));
    } else if (isTTY) {
      printNote(
        formatSimulationNote(res),
        res.ok ? "Simulation Result" : "Simulation Report",
      );
    } else {
      console.log(formatSimulationNote(res));
    }
    if (!res.ok) process.exitCode = 1;
    return;
  }
  if (canPrompt(parsed, isTTY)) {
    intro("Albus Local Dev CLI");
    await promptSimulator({ root, apiBaseUrl, dbConfig: status.dbConfig });
    outro("Done.");
    return;
  }
  throw new Error(
    `Simulation event required in non-interactive mode. Valid events: ${VALID_SIMULATION_EVENTS.join(", ")}`,
  );
}

async function runAiSubcommand(parsed, { isTTY }) {
  if (parsed.json) {
    console.log(JSON.stringify(readAiConfigStatus()));
    return;
  }
  if (canPrompt(parsed, isTTY)) {
    intro("Albus Local Dev CLI");
    await promptAiConfig();
    outro("Done.");
    return;
  }
  console.log(formatAiStatus(readAiConfigStatus()));
}

async function runSnapshotAction(action, parsed, { root }) {
  if ((action === "list" || action === "fast-reset") && parsed.arg2) {
    throw new Error(`Snapshot "${action}" does not take a snapshot name.`);
  }
  if (action === "list") {
    const snapshots = listSnapshots({ root });
    console.log(
      parsed.json
        ? JSON.stringify({ snapshots })
        : formatSnapshotList(snapshots),
    );
    return;
  }
  const dbConfig = await resolveDatabaseConfig({ root });
  const name = parsed.arg2 || "maximal";
  if (action === "save") {
    const meta = await saveSnapshot({ root, name, dbConfig });
    console.log(
      parsed.json
        ? JSON.stringify(meta)
        : `Saved snapshot "${meta.name}" (${meta.sizeBytes} bytes, ${meta.durationMs}ms).`,
    );
    return;
  }
  if (action === "restore") {
    const res = await restoreSnapshot({
      root,
      name,
      dbConfig,
      force: parsed.force,
    });
    console.log(
      parsed.json
        ? JSON.stringify(res)
        : `Restored snapshot "${res.name}" in ${res.durationMs}ms.`,
    );
    return;
  }
  const res = await fastResetMaximal({
    root,
    dbConfig,
    onProgress: parsed.json
      ? undefined
      : (event) => console.log(`[seed] ${formatProgressMessage(event)}`),
  });
  console.log(
    parsed.json
      ? JSON.stringify(res)
      : `Fast-reset completed via ${res.mode} in ${res.durationMs}ms.`,
  );
}

async function runSnapshotSubcommand(parsed, { root, isTTY }) {
  if (!parsed.arg1 && canPrompt(parsed, isTTY)) {
    const dbConfig = await resolveDatabaseConfig({ root });
    intro("Albus Local Dev CLI");
    await promptSnapshotMenu({ root, dbConfig });
    outro("Done.");
    return;
  }
  const action = parsed.arg1 || "list";
  if (!VALID_SNAPSHOT_ACTIONS.includes(action)) {
    throw new Error(
      `Unknown snapshot action "${action}". Expected one of: ${VALID_SNAPSHOT_ACTIONS.join(", ")}`,
    );
  }
  await runSnapshotAction(action, parsed, { root });
}

async function runDoctorSubcommand(parsed, { root, isTTY }) {
  const report = await runDoctorChecks({ root });
  if (parsed.json) {
    console.log(JSON.stringify(report));
  } else if (isTTY) {
    intro("Albus Local Dev CLI");
    printNote(formatDoctorReport(report), "Environment Doctor");
    outro(report.ok ? "Environment ready." : "Issues detected.");
  } else {
    console.log(formatDoctorReport(report));
  }
  if (!report.ok) process.exitCode = 1;
}

async function runPsqlSubcommand(_parsed, { root }) {
  const dbConfig = await resolveDatabaseConfig({ root });
  const res = openDbShell({ dbConfig });
  if (res.status !== 0) process.exitCode = res.status;
}

async function runStudioSubcommand(_parsed, { root }) {
  const dbConfig = await resolveDatabaseConfig({ root });
  const res = openDrizzleStudio({ root, dbConfig });
  if (res.status !== 0) process.exitCode = res.status;
}

async function runSandboxSubcommand(parsed, { root, isTTY }) {
  const apiBaseUrl = resolveApiBaseUrl(process.env);
  if (canPrompt(parsed, isTTY)) {
    intro("Albus Local Dev CLI");
    await promptAlbusSandbox({ root, apiBaseUrl });
    outro("Done.");
    return;
  }
  const res = launchAlbusSandboxShell({ root, apiBaseUrl });
  if (res.status !== 0) process.exitCode = res.status;
}

async function runChecksSubcommand(parsed, { root, isTTY }) {
  if (parsed.arg1) {
    const res = runQuickCheck(parsed.arg1, { root });
    if (res.status !== 0) process.exitCode = res.status;
    return;
  }
  if (canPrompt(parsed, isTTY)) {
    intro("Albus Local Dev CLI");
    await promptQuickChecks({ root });
    outro("Done.");
    return;
  }
  const valid = QUICK_CHECKS.map((c) => c.id).join(", ");
  throw new Error(
    `Quick check ID required in non-interactive mode. Valid checks: ${valid}`,
  );
}

const DX_HANDLERS = {
  open: runOpenSubcommand,
  otp: runOtpSubcommand,
  simulate: runSimulateSubcommand,
  ai: runAiSubcommand,
  snapshot: runSnapshotSubcommand,
  doctor: runDoctorSubcommand,
  psql: runPsqlSubcommand,
  studio: runStudioSubcommand,
  sandbox: runSandboxSubcommand,
  checks: runChecksSubcommand,
};

export async function dispatchDxCommand(command, parsed, ctx) {
  const handler = DX_HANDLERS[command];
  if (!handler) return false;
  await handler(parsed, ctx);
  return true;
}
