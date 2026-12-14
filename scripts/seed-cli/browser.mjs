import { spawn } from "node:child_process";
import { isCancel, log, select } from "@clack/prompts";
import {
  buildDeepLinks,
  resolveApiBaseUrl,
  resolveWebBaseUrl,
} from "./format.mjs";

const DESTINATION_SPECS = [
  { value: "portal", key: "portal", label: "Portal" },
  { value: "inbox", key: "inbox", label: "Teammate Inbox" },
  { value: "ai-studio", key: "aiStudio", label: "AI Studio" },
  { value: "operator", key: "operator", label: "Operator" },
  { value: "qa-monitors", key: "qaMonitors", label: "QA Monitors" },
  { value: "channels", key: "channels", label: "Channels" },
  { value: "help-center", key: "helpCenter", label: "Help Center" },
  { value: "status-page", key: "statusPage", label: "Status Page" },
  { value: "billing", key: "billing", label: "Billing" },
  { value: "kaneo", key: "kaneoBoards", label: "Kaneo Boards" },
  { value: "www", key: "marketing", label: "Marketing Site (apps/www)" },
  { value: "mailpit", key: "mailpit", label: "Mailpit Inbox" },
  { value: "api-health", key: "apiHealth", label: "API Health" },
];

export const VALID_BROWSER_TARGETS = DESTINATION_SPECS.map(
  (spec) => spec.value,
);

function resolveUrls(urls, env = process.env) {
  if (urls && typeof urls === "object") return urls;
  return buildDeepLinks({
    webBase: resolveWebBaseUrl(env, true),
    apiBase: resolveApiBaseUrl(env),
  });
}

export function buildBrowserDestinations(urls) {
  const resolved = resolveUrls(urls);
  return DESTINATION_SPECS.map(({ value, key, label }) => {
    const url = resolved[key] ?? resolved[value] ?? "";
    return { value, label, hint: url, url };
  });
}

function validateHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new Error("A valid http:// or https:// URL is required.");
  }
  if (/[\r\n\0]/.test(rawUrl)) {
    throw new Error("URL must not contain control characters.");
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Refusing to open unsupported URL protocol "${parsed.protocol}" (only http: and https: are allowed).`,
    );
  }
  return parsed.href;
}

function buildOpenCommand(safeUrl, platform) {
  if (platform === "darwin") {
    return { command: "open", args: [safeUrl] };
  }
  if (platform === "win32") {
    return { command: "cmd", args: ["/c", "start", "", safeUrl] };
  }
  return { command: "xdg-open", args: [safeUrl] };
}

export function openUrlInBrowser(
  url,
  { platform = process.platform, spawnFn = spawn } = {},
) {
  const safeUrl = validateHttpUrl(url);
  const { command, args } = buildOpenCommand(safeUrl, platform);
  const child = spawnFn(command, args, {
    detached: true,
    stdio: "ignore",
  });
  if (typeof child?.on === "function") {
    child.on("error", (error) => {
      process.stderr.write(`Failed to open browser: ${error.message}\n`);
    });
  }
  if (typeof child?.unref === "function") {
    child.unref();
  }
  return { url: safeUrl, command, args };
}

export function runOpenCommand({
  target,
  urls,
  openFn = openUrlInBrowser,
  logFn = console.log,
} = {}) {
  const destinations = buildBrowserDestinations(urls);
  const normalized =
    typeof target === "string" && target.trim()
      ? target.trim().toLowerCase()
      : "inbox";
  const match = destinations.find((item) => item.value === normalized);
  if (!match) {
    throw new Error(
      `Unknown target "${target}". Valid targets: ${VALID_BROWSER_TARGETS.join(", ")}`,
    );
  }
  if (!match.url) {
    throw new Error(`No URL configured for target "${match.value}".`);
  }
  openFn(match.url);
  logFn(`Opened ${match.label}: ${match.url}`);
  return { target: match.value, label: match.label, url: match.url };
}

export async function promptOpenInBrowser({
  urls,
  openFn = openUrlInBrowser,
  selectFn = select,
} = {}) {
  const destinations = buildBrowserDestinations(urls);
  const choice = await selectFn({
    message: "Open a local destination in your browser",
    options: destinations.map(({ value, label, hint }) => ({
      value,
      label,
      hint,
    })),
  });
  if (isCancel(choice)) return null;
  const match = destinations.find((item) => item.value === choice);
  if (!match || !match.url) return null;
  openFn(match.url);
  log.success(`Opened ${match.label}: ${match.url}`);
  return match;
}
