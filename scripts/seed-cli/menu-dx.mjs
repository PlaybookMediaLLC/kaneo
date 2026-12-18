import { confirm, isCancel, log, select, spinner } from "@clack/prompts";
import { promptAiConfig } from "./ai-config.mjs";
import { promptAlbusSandbox } from "./albus-sandbox.mjs";
import { promptOpenInBrowser } from "./browser.mjs";
import { VALID_MODULE_NAMES } from "./catalog.mjs";
import {
  formatDoctorReport,
  openDbShell,
  openDrizzleStudio,
  runDoctorChecks,
  stopDemoContainers,
} from "./doctor.mjs";
import {
  buildStatusJson,
  formatProgressMessage,
  printNote,
  resolveApiBaseUrl,
} from "./format.mjs";
import { promptMailpitOtp, runOtpCommand } from "./mailpit.mjs";
import { promptSimulator } from "./simulator.mjs";
import { fastResetMaximal, promptSnapshotMenu } from "./snapshot.mjs";
import { collectStackStatus } from "./stack.mjs";

export const ROOT_MENU_OPTIONS = [
  {
    value: "start",
    label: "Start demo stack & seed",
    hint: "Postgres, Mailpit, API :1390, Web :5190 + optional apps/www",
  },
  {
    value: "seed",
    label: "Seed / re-seed workspace",
    hint: "Maximal, presets, custom modules, or fast <1s snapshot reset",
  },
  {
    value: "open-otp",
    label: "Open in browser & Mailpit OTP",
    hint: "13 clickable screens, copy latest OTP, watch Mailpit",
  },
  {
    value: "simulate",
    label: "Simulate inbound event",
    hint: "WhatsApp, SMS, Voice TwiML, Discord, Billing, Inbox, Email",
  },
  {
    value: "ai",
    label: "AI provider & BYOK config",
    hint: "OpenRouter, OpenAI, Anthropic, local Ollama, or offline",
  },
  {
    value: "ops",
    label: "Doctor, DB shell, snapshots & containers",
    hint: "Preflight, psql, Drizzle Studio, save/restore DB, stop containers",
  },
  {
    value: "sandbox",
    label: "Albus CLI sandbox & quick checks",
    hint: "Pre-wired albus shell, guardrails, openapi, i18n, branding",
  },
  {
    value: "www",
    label: "Start marketing site",
    hint: "apps/www on http://localhost:3002",
  },
  {
    value: "status",
    label: "Show live status, links & demo credentials",
    hint: "All 5 ports, 13 deep URLs & local password",
  },
  { value: "exit", label: "Exit" },
];

const OPEN_OTP_OPTIONS = [
  {
    value: "open",
    label: "Open a screen in browser",
    hint: "13 clickable local destinations",
  },
  {
    value: "otp",
    label: "Fetch & copy latest Mailpit OTP / link",
    hint: "Reads Mailpit :51391",
  },
  {
    value: "watch",
    label: "Watch Mailpit live for incoming OTPs",
    hint: "1.5s poll, Ctrl+C to stop",
  },
  { value: "back", label: "Back to main menu" },
];

const OPS_MENU_OPTIONS = [
  {
    value: "doctor",
    label: "Environment doctor",
    hint: "Node, pnpm, Docker, ports, artifacts, DB, AI",
  },
  {
    value: "psql",
    label: "Open Postgres psql shell",
    hint: "Local DB only",
  },
  {
    value: "studio",
    label: "Launch Drizzle Studio",
    hint: "Local database browser",
  },
  {
    value: "snapshots",
    label: "Manage DB snapshots",
    hint: "Fast-reset (<1s), save, restore, list",
  },
  {
    value: "stop",
    label: "Stop demo Docker containers",
    hint: "kaneo-demo-postgres & kaneo-demo-mailpit",
  },
  { value: "back", label: "Back to main menu" },
];

async function requireLocalDb(root) {
  const status = await collectStackStatus({ root });
  if (!status.dbConfig) {
    log.warn(
      "No local database is reachable yet (Demo Postgres :54480 / .env DATABASE_URL).",
    );
    return null;
  }
  return status.dbConfig;
}

async function runDoctorAction(root) {
  const spin = spinner();
  spin.start("Running environment preflight checks...");
  try {
    const report = await runDoctorChecks({ root });
    spin.stop(
      report.ok ? "Environment checks passed." : "Environment issues found.",
    );
    printNote(formatDoctorReport(report), "Environment Doctor");
  } catch (error) {
    spin.error("Doctor checks failed.");
    throw error;
  }
}

async function runStopContainersAction() {
  const ok = await confirm({
    message: "Stop running demo containers (Postgres & Mailpit)?",
    initialValue: true,
  });
  if (isCancel(ok) || !ok) return;
  const res = stopDemoContainers();
  if (res.stopped.length > 0) {
    log.success(`Stopped container(s): ${res.stopped.join(", ")}`);
  } else if (res.ok) {
    log.info("Demo containers are already stopped.");
  } else {
    log.error("Failed to stop one or more demo containers.");
  }
}

export async function runFastResetWithSpinner({ root, dbConfig }) {
  const spin = spinner();
  spin.start("Fast-resetting maximal workspace...");
  try {
    const result = await fastResetMaximal({
      root,
      dbConfig,
      onProgress: (event) => spin.message(formatProgressMessage(event)),
    });
    const label =
      result.mode === "snapshot"
        ? `Restored maximal snapshot in ${result.durationMs}ms.`
        : `Seeded maximal workspace & cached snapshot in ${result.durationMs}ms.`;
    spin.stop(label);
    return [...VALID_MODULE_NAMES];
  } catch (error) {
    spin.error("Fast reset failed.");
    throw error;
  }
}

export async function runOpenOtpSubmenu({ root }) {
  while (true) {
    const action = await select({
      message: "Browser & Mailpit OTP",
      options: OPEN_OTP_OPTIONS,
    });
    if (isCancel(action) || action === "back") return;
    try {
      if (action === "open") {
        const urls = buildStatusJson(await collectStackStatus({ root })).urls;
        await promptOpenInBrowser({ urls });
      } else if (action === "otp") {
        await promptMailpitOtp();
      } else if (action === "watch") {
        await runOtpCommand({ copy: true, watch: true });
      }
    } catch (error) {
      log.error(error instanceof Error ? error.message : String(error));
    }
  }
}

export async function runSimulateSubmenu({ root }) {
  const status = await collectStackStatus({ root });
  await promptSimulator({
    root,
    apiBaseUrl: resolveApiBaseUrl(process.env),
    dbConfig: status.dbConfig,
  });
}

export async function runAiSubmenu() {
  await promptAiConfig();
}

export async function runOpsSubmenu({ root }) {
  const handlers = {
    doctor: () => runDoctorAction(root),
    psql: async () => {
      const dbConfig = await requireLocalDb(root);
      if (dbConfig) openDbShell({ dbConfig });
    },
    studio: async () => {
      const dbConfig = await requireLocalDb(root);
      if (dbConfig) openDrizzleStudio({ root, dbConfig });
    },
    snapshots: async () => {
      const dbConfig = await requireLocalDb(root);
      if (dbConfig) await promptSnapshotMenu({ root, dbConfig });
    },
    stop: () => runStopContainersAction(),
  };

  while (true) {
    const action = await select({
      message: "Doctor, DB & Containers",
      options: OPS_MENU_OPTIONS,
    });
    if (isCancel(action) || action === "back") return;
    try {
      await handlers[action]?.();
    } catch (error) {
      log.error(error instanceof Error ? error.message : String(error));
    }
  }
}

export async function runSandboxSubmenu({ root }) {
  await promptAlbusSandbox({
    root,
    apiBaseUrl: resolveApiBaseUrl(process.env),
  });
}
