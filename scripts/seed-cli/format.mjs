import { note } from "@clack/prompts";
import { PORTS, WORKSPACE } from "../dev-demo/lib.mjs";
import { labelForStage } from "./catalog.mjs";

export const WWW_PORT = 3002;
export const DEMO_ACCOUNTS = {
  teammate: "portal-demo@example.test",
  customer: "portal-customer@example.test",
};

export function formatCounts(counts) {
  if (!counts || typeof counts !== "object") return "";
  const pairs = Object.entries(counts).filter(
    ([, value]) => typeof value === "number" || typeof value === "string",
  );
  if (pairs.length === 0) return "";
  return pairs.map(([key, value]) => `${key}: ${value}`).join(", ");
}

export function formatProgressMessage(event) {
  const label = event.label || labelForStage(event.stage);
  if (event.event === "stage_start") return `Seeding ${label}...`;
  if (event.event === "stage_done") {
    const countsText = formatCounts(event.counts);
    return countsText ? `Seeded ${label} (${countsText})` : `Seeded ${label}`;
  }
  if (event.event === "stage_skipped") return `Skipped ${label}`;
  return `Seeding ${label}...`;
}

function buildStageCountLines(events, summary) {
  const doneEvents = events.filter((event) => event.event === "stage_done");
  if (doneEvents.length > 0) {
    return doneEvents.map((event) => {
      const label = event.label || labelForStage(event.stage);
      const counts = formatCounts(event.counts);
      return counts ? `  ${label}: ${counts}` : `  ${label}: done`;
    });
  }
  if (summary?.counts && typeof summary.counts === "object") {
    return Object.entries(summary.counts).map(([stage, value]) => {
      const label = labelForStage(stage);
      if (value && typeof value === "object") {
        return `  ${label}: ${formatCounts(value) || "done"}`;
      }
      return `  ${label}: ${value}`;
    });
  }
  return [];
}

export function resolveWebBaseUrl(env, demoStack) {
  if (env.KANEO_CLIENT_URL) return env.KANEO_CLIENT_URL.replace(/\/$/, "");
  if (env.VITE_CLIENT_URL) return env.VITE_CLIENT_URL.replace(/\/$/, "");
  return demoStack ? `http://127.0.0.1:${PORTS.web}` : "http://localhost:5173";
}

export function resolveApiBaseUrl(env) {
  if (env.KANEO_API_URL) return env.KANEO_API_URL.replace(/\/$/, "");
  return `http://127.0.0.1:${PORTS.api}`;
}

export function buildDeepLinks({ webBase, apiBase, workspaceId = WORKSPACE }) {
  return {
    portal: `${webBase}/portal/${workspaceId}`,
    inbox: `${webBase}/feedback/${workspaceId}/conversations/all`,
    aiStudio: `${webBase}/feedback/${workspaceId}/autopilot`,
    operator: `${webBase}/feedback/${workspaceId}/operator`,
    qaMonitors: `${webBase}/feedback/${workspaceId}/qa-monitors`,
    channels: `${webBase}/feedback/${workspaceId}/settings/conversations/channels`,
    helpCenter: `${webBase}/feedback/${workspaceId}/help-center`,
    statusPage: `${webBase}/feedback/${workspaceId}/status-page`,
    billing: `${webBase}/feedback/${workspaceId}/settings/billing`,
    kaneoBoards: `${webBase}/dashboard/workspace/${workspaceId}`,
    marketing: `http://localhost:${WWW_PORT}`,
    mailpit: `http://127.0.0.1:${PORTS.inbox}`,
    apiHealth: `${apiBase}/api/health`,
  };
}

function buildUrlLines(links, { includeWww = true, includeApiHealth = false }) {
  const lines = [
    `  Portal:          ${links.portal}`,
    `  Teammate Inbox:  ${links.inbox}`,
    `  AI Studio:       ${links.aiStudio}`,
    `  Operator:        ${links.operator}`,
    `  QA Monitors:     ${links.qaMonitors}`,
    `  Channels:        ${links.channels}`,
    `  Help Center:     ${links.helpCenter}`,
    `  Status Page:     ${links.statusPage}`,
    `  Billing:         ${links.billing}`,
    `  Kaneo Boards:    ${links.kaneoBoards}`,
  ];
  if (includeWww) lines.push(`  Marketing Site:  ${links.marketing}`);
  lines.push(`  Mailpit:         ${links.mailpit}`);
  if (includeApiHealth) lines.push(`  API Health:      ${links.apiHealth}`);
  return lines;
}

function buildAccountLines({ demoPassword, secretsPath }) {
  const lines = [
    "Demo accounts:",
    demoPassword
      ? `  Teammate:  ${DEMO_ACCOUNTS.teammate}  ${demoPassword}`
      : `  Teammate:  ${DEMO_ACCOUNTS.teammate}`,
    demoPassword
      ? `  Customer:  ${DEMO_ACCOUNTS.customer}  ${demoPassword}`
      : `  Customer:  ${DEMO_ACCOUNTS.customer}`,
  ];
  if (demoPassword && secretsPath) {
    lines.push(`  Saved in:  ${secretsPath}`);
  } else if (!demoPassword) {
    lines.push(
      secretsPath
        ? `  Password:  stored in ${secretsPath}`
        : "  Password:  set via QUILLS_DEMO_PASSWORD (or run `pnpm dev:cli start`)",
    );
  }
  return lines;
}

export function buildSummaryNote({
  summary,
  events,
  dbConfig,
  modules,
  env = process.env,
  wwwRunning = false,
}) {
  const workspaceId = summary?.workspaceId || WORKSPACE;
  const webBase = resolveWebBaseUrl(env, dbConfig.demoStack);
  const apiBase = resolveApiBaseUrl(env);
  const links = buildDeepLinks({ webBase, apiBase, workspaceId });
  const lines = [
    `Workspace:  ${workspaceId}`,
    `Database:   ${dbConfig.target} (${dbConfig.source})`,
    `Modules:    ${(summary?.modules || modules).join(", ")}`,
  ];

  const countLines = buildStageCountLines(events, summary);
  if (countLines.length > 0) {
    lines.push("", "Seeded counts:", ...countLines);
  }

  const demoPassword =
    env.QUILLS_DEMO_PASSWORD || dbConfig.demoPassword || null;

  lines.push(
    "",
    "Direct URLs:",
    ...buildUrlLines(links, {
      includeWww: wwwRunning,
      includeApiHealth: false,
    }),
    "",
    ...buildAccountLines({ demoPassword, secretsPath: dbConfig.secretsPath }),
  );
  return lines.join("\n");
}

export function formatServiceSummary(services) {
  const items = [
    `Web :${services.web.port} ${services.web.running ? "up" : "down"}`,
    `API :${services.api.port} ${services.api.running ? "up" : "down"}`,
    `Marketing :${services.www.port} ${services.www.running ? "up" : "down"}`,
    `Mailpit :${services.mailpit.port} ${services.mailpit.running ? "up" : "down"}`,
    `Postgres :${services.db.port} ${services.db.running ? "up" : "down"}`,
  ];
  return `Services: ${items.join(" | ")}`;
}

function buildServiceStatusLines(services) {
  const ordered = [
    ["Web App", services.web],
    ["API Server", services.api],
    ["Marketing (apps/www)", services.www],
    ["Mailpit Inbox", services.mailpit],
    ["Demo Postgres", services.db],
  ];
  return ordered.map(([label, info]) => {
    const state = info.running ? "running" : "stopped";
    return `  ${label.padEnd(22)} :${String(info.port).padEnd(6)} ${state}`;
  });
}

export function buildStatusNote({
  services,
  dbConfig,
  demoPassword,
  secretsPath,
  env = process.env,
  workspaceId = WORKSPACE,
}) {
  const demoStack = Boolean(
    dbConfig?.demoStack || services.web.running || services.api.running,
  );
  const webBase = resolveWebBaseUrl(env, demoStack);
  const apiBase = resolveApiBaseUrl(env);
  const links = buildDeepLinks({ webBase, apiBase, workspaceId });
  const effectivePassword =
    env.QUILLS_DEMO_PASSWORD || dbConfig?.demoPassword || demoPassword || null;
  const effectiveSecretsPath = dbConfig?.secretsPath || secretsPath || null;

  const lines = [
    "Services:",
    ...buildServiceStatusLines(services),
    "",
    `Database:  ${dbConfig ? `${dbConfig.target} (${dbConfig.source})` : "not reachable"}`,
    "",
    "Direct URLs:",
    ...buildUrlLines(links, { includeWww: true, includeApiHealth: true }),
    "",
    ...buildAccountLines({
      demoPassword: effectivePassword,
      secretsPath: effectiveSecretsPath,
    }),
  ];
  return lines.join("\n");
}

export function printNote(text, title) {
  const longest = text
    .split("\n")
    .reduce((max, line) => Math.max(max, line.length), title.length);
  const columns = Math.max(process.stdout.columns || 0, longest + 8);
  const output = new Proxy(process.stdout, {
    get(target, prop) {
      if (prop === "columns") return columns;
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  note(text, title, { output });
}

export function buildStatusJson({
  services,
  dbConfig,
  demoPassword,
  secretsPath,
  env = process.env,
  workspaceId = WORKSPACE,
}) {
  const demoStack = Boolean(
    dbConfig?.demoStack || services.web.running || services.api.running,
  );
  const webBase = resolveWebBaseUrl(env, demoStack);
  const apiBase = resolveApiBaseUrl(env);
  const links = buildDeepLinks({ webBase, apiBase, workspaceId });
  const effectivePassword =
    env.QUILLS_DEMO_PASSWORD || dbConfig?.demoPassword || demoPassword || null;
  const effectiveSecretsPath = dbConfig?.secretsPath || secretsPath || null;

  return {
    workspaceId,
    services,
    database: dbConfig
      ? { target: dbConfig.target, source: dbConfig.source }
      : null,
    urls: links,
    accounts: {
      teammate: { email: DEMO_ACCOUNTS.teammate, password: effectivePassword },
      customer: { email: DEMO_ACCOUNTS.customer, password: effectivePassword },
      secretsPath: effectiveSecretsPath,
    },
  };
}
