import { PORTS, WORKSPACE } from "../dev-demo/lib.mjs";
import { labelForStage } from "./catalog.mjs";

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
  if (event.event === "stage_start") {
    return `Seeding ${label}...`;
  }
  if (event.event === "stage_done") {
    const countsText = formatCounts(event.counts);
    return countsText ? `Seeded ${label} (${countsText})` : `Seeded ${label}`;
  }
  if (event.event === "stage_skipped") {
    return `Skipped ${label}`;
  }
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

function resolveWebBaseUrl(env, demoStack) {
  if (env.KANEO_CLIENT_URL) return env.KANEO_CLIENT_URL.replace(/\/$/, "");
  if (env.VITE_CLIENT_URL) return env.VITE_CLIENT_URL.replace(/\/$/, "");
  return demoStack ? `http://127.0.0.1:${PORTS.web}` : "http://localhost:5173";
}

export function buildSummaryNote({
  summary,
  events,
  dbConfig,
  modules,
  env = process.env,
}) {
  const workspaceId = summary?.workspaceId || WORKSPACE;
  const webBase = resolveWebBaseUrl(env, dbConfig.demoStack);
  const lines = [
    `Workspace:  ${workspaceId}`,
    `Database:   ${dbConfig.target} (${dbConfig.source})`,
    `Modules:    ${(summary?.modules || modules).join(", ")}`,
  ];

  const countLines = buildStageCountLines(events, summary);
  if (countLines.length > 0) {
    lines.push("", "Seeded counts:", ...countLines);
  }

  lines.push(
    "",
    "Direct URLs:",
    `  Portal:        ${webBase}/portal/${workspaceId}`,
    `  Teammate App:  ${webBase}/feedback/${workspaceId}`,
    `  AI Studio:     ${webBase}/feedback/${workspaceId}/autopilot`,
    `  Kaneo Boards:  ${webBase}/dashboard/workspace/${workspaceId}`,
    `  Mailpit:       http://127.0.0.1:${PORTS.inbox}`,
    "",
    "Demo login emails:",
    "  Teammate:  portal-demo@example.test",
    "  Customer:  portal-customer@example.test",
  );

  if (dbConfig.secretsPath) {
    lines.push(`  Password:  stored in ${dbConfig.secretsPath}`);
  } else {
    lines.push(
      "  Password:  set via QUILLS_DEMO_PASSWORD (or .cache/dev-demo/secrets.env)",
    );
  }

  return lines.join("\n");
}
