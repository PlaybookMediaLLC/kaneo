import { spawnSync } from "node:child_process";
import { isCancel, log, select } from "@clack/prompts";
import { PORTS } from "../dev-demo/lib.mjs";
import { openUrlInBrowser } from "./browser.mjs";
import { printNote } from "./format.mjs";

const AUTH_LINK_RE = /\/auth|verify|token=|magic|callback/i;
const LOCAL_URL_RE =
  /https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?[^\s"'<>)]+/gi;
const NOISE_RE =
  /https?:\/\/\S+|#[0-9a-f]{3,8}\b|\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z?)?\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/gi;
const CTX_OTP_RE =
  /(?:code|otp|pin|passcode|verification)\s*(?:is|:|-)?\s*(\d{6})\b/i;
const NO_CLIP = { ok: false, tool: null };
const firstText = (...vals) =>
  vals.find((v) => typeof v === "string" && v) ?? "";

const stripMarkup = (raw) =>
  raw
    .replace(/<(?:style|script)[\s\S]*?<\/(?:style|script)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x?[0-9a-f]+;|&(?:nbsp|amp|lt|gt|quot);/gi, " ");

export function extractOtpFromText(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const cleaned = stripMarkup(text).replace(NOISE_RE, " ");
  const m =
    cleaned.match(CTX_OTP_RE) ??
    cleaned.match(/(?<![\d#.:/-])\b(\d{6})\b(?![\d.:/-])/);
  return m ? m[1] : null;
}

export function extractAuthLinkFromText(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  for (const raw of text.match(LOCAL_URL_RE) ?? []) {
    try {
      const u = new URL(raw.replace(/&amp;/gi, "&").replace(/[.,;:\]]+$/, ""));
      if (AUTH_LINK_RE.test(`${u.pathname}${u.search}`)) return u.href;
    } catch {
      continue;
    }
  }
  return null;
}

const formatTo = (rawTo) =>
  typeof rawTo === "string"
    ? rawTo
    : Array.isArray(rawTo)
      ? rawTo
          .map((x) =>
            typeof x === "string" ? x : firstText(x?.Address, x?.address),
          )
          .filter(Boolean)
          .join(", ")
      : "";

async function mailpitGet(path, { inboxPort = PORTS.inbox, fetchFn = fetch }) {
  const base = `http://127.0.0.1:${inboxPort}`;
  let res;
  try {
    res = await fetchFn(`${base}${path}`);
  } catch {
    throw new Error(
      `Mailpit is unreachable at ${base}. Start the demo stack first (\`pnpm dev:cli start\`).`,
    );
  }
  if (!res.ok)
    throw new Error(`Mailpit request failed (${res.status}) at ${base}${path}`);
  return res.json();
}

export async function listRecentMailpitMessages(opts = {}) {
  const path = `/api/v1/messages?limit=${opts.limit ?? 5}`;
  const data = await mailpitGet(path, opts);
  return (Array.isArray(data?.messages) ? data.messages : []).map((m) => ({
    id: firstText(m.ID, m.id),
    to: formatTo(m.To ?? m.to),
    subject: firstText(m.Subject, m.subject),
    created: firstText(m.Created, m.created, m.Date, m.date),
  }));
}

export async function fetchLatestMailpitAuth(opts = {}) {
  const inboxUrl = `http://127.0.0.1:${opts.inboxPort ?? PORTS.inbox}`;
  const data = await mailpitGet("/api/v1/messages?limit=10", opts);
  const list = Array.isArray(data?.messages) ? data.messages : [];
  if (list.length === 0) return { found: false, inboxUrl };
  const latest = list[0];
  const id = firstText(latest.ID, latest.id);
  const d = await mailpitGet(`/api/v1/message/${encodeURIComponent(id)}`, opts);
  const subject = firstText(d.Subject, d.subject, latest.Subject);
  const textBody = firstText(d.Text, d.text);
  const htmlBody = firstText(d.HTML, d.html);
  const compact = stripMarkup(textBody || htmlBody || subject)
    .replace(/\s+/g, " ")
    .trim();
  const snippet = firstText(
    latest.Snippet,
    d.Snippet,
    compact.length > 140 ? `${compact.slice(0, 137)}...` : compact,
  );
  const sources = [textBody, htmlBody, subject, snippet];
  return {
    found: true,
    id,
    to: formatTo(d.To ?? d.to ?? latest.To ?? latest.to),
    subject,
    created: firstText(d.Created, latest.Created, d.Date),
    otp: sources.map(extractOtpFromText).find(Boolean) ?? null,
    link: sources.map(extractAuthLinkFromText).find(Boolean) ?? null,
    snippet,
    inboxUrl,
  };
}

const CLIP_MAP = { darwin: [["pbcopy"]], win32: [["clip"]] };

export function copyToClipboard(text, opts = {}) {
  if (typeof text !== "string" || !text) return { ...NO_CLIP };
  const spawnSyncFn = opts.spawnSyncFn ?? spawnSync;
  const tools = CLIP_MAP[opts.platform ?? process.platform] ?? [
    ["wl-copy"],
    ["xclip", ["-selection", "clipboard"]],
  ];
  const execOpts = {
    input: text,
    encoding: "utf8",
    stdio: ["pipe", "ignore", "ignore"],
    timeout: 2000,
  };
  for (const [cmd, args = []] of tools) {
    try {
      const res = spawnSyncFn(cmd, args, execOpts);
      if (!res?.error && res?.status === 0) return { ok: true, tool: cmd };
    } catch {
      continue;
    }
  }
  return { ...NO_CLIP };
}

function formatAuthLines(auth, clip) {
  return [
    `To:       ${auth.to || "(unknown)"}`,
    `Subject:  ${auth.subject || "(no subject)"}`,
    auth.otp && `OTP Code: ${auth.otp}`,
    auth.link && `Auth URL: ${auth.link}`,
    !auth.otp && !auth.link && auth.snippet && `Snippet:  ${auth.snippet}`,
    clip.ok &&
      `Copied:   ${auth.otp ? "OTP code" : "auth link"} copied (${clip.tool})`,
    `Mailpit:  ${auth.inboxUrl}`,
  ].filter(Boolean);
}

const copyAuthValue = (auth, copyFn) => {
  const val = auth.otp || auth.link || null;
  return auth.found && val ? copyFn(val) : NO_CLIP;
};

function emitAuth(auth, { copy, json, copyFn, logFn }) {
  const clip = copy ? copyAuthValue(auth, copyFn) : NO_CLIP;
  const record = { ...auth, copied: clip.ok, clipboardTool: clip.tool };
  if (json) logFn(JSON.stringify(record));
  else if (!auth.found) logFn(`No emails in Mailpit yet (${auth.inboxUrl}).`);
  else logFn(formatAuthLines(auth, clip).join("\n"));
  return record;
}

async function watchAuth(initial, cfg) {
  let lastId = initial.found ? initial.id : null;
  let last = initial.found
    ? emitAuth(initial, cfg)
    : { ...initial, copied: false, clipboardTool: null };
  if (!initial.found && !cfg.json)
    cfg.logFn(`Waiting for email on ${initial.inboxUrl}...`);
  let stopped = Boolean(cfg.signal?.aborted);
  let wake = null;
  const stop = () => {
    stopped = true;
    wake?.();
  };
  process.on("SIGINT", stop);
  cfg.signal?.addEventListener("abort", stop, { once: true });
  const deadline = Date.now() + cfg.timeoutMs;
  try {
    while (!stopped && Date.now() < deadline) {
      const waitMs = Math.min(cfg.pollIntervalMs, deadline - Date.now());
      await new Promise((done) => {
        const t = setTimeout(done, Math.max(1, waitMs));
        wake = () => (clearTimeout(t), done());
      });
      if (stopped) break;
      const next = await fetchLatestMailpitAuth(cfg);
      if (next.found && next.id !== lastId) {
        lastId = next.id;
        last = emitAuth(next, cfg);
      }
    }
  } finally {
    process.off("SIGINT", stop);
    cfg.signal?.removeEventListener("abort", stop);
  }
  return last;
}

export async function runOtpCommand(opts = {}) {
  const cfg = {
    copy: true,
    watch: false,
    json: false,
    inboxPort: PORTS.inbox,
    fetchFn: fetch,
    copyFn: copyToClipboard,
    logFn: console.log,
    pollIntervalMs: 1500,
    timeoutMs: 120_000,
    ...opts,
  };
  const first = await fetchLatestMailpitAuth(cfg);
  return cfg.watch ? watchAuth(first, cfg) : emitAuth(first, cfg);
}

export async function promptMailpitOtp(opts = {}) {
  const copyFn = opts.copyFn ?? copyToClipboard;
  const auth = await fetchLatestMailpitAuth(opts);
  if (auth.found) {
    const text = formatAuthLines(auth, copyAuthValue(auth, copyFn)).join("\n");
    printNote(text, "Latest Mailpit Email");
  } else {
    log.info(`Mailpit inbox is currently empty (${auth.inboxUrl}).`);
  }
  const action = await (opts.selectFn ?? select)({
    message: "Mailpit action",
    options: [
      { value: "watch", label: "Watch for next email", hint: "1.5s poll" },
      { value: "open", label: "Open Mailpit in browser", hint: auth.inboxUrl },
      { value: "back", label: "Back" },
    ],
  });
  if (isCancel(action) || action === "back") return auth;
  if (action === "open") {
    (opts.openFn ?? openUrlInBrowser)(auth.inboxUrl);
    log.success(`Opened Mailpit: ${auth.inboxUrl}`);
    return auth;
  }
  return runOtpCommand({ copy: true, watch: true, ...opts, copyFn });
}
