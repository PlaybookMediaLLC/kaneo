import { existsSync, readFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { confirm, isCancel, select, spinner, text } from "@clack/prompts";
import { PORTS, WORKSPACE } from "../dev-demo/lib.mjs";
import { DEMO_ACCOUNTS, printNote, resolveApiBaseUrl } from "./format.mjs";
import { readLocalCredentials } from "./runner.mjs";
import * as P from "./simulator-payloads.mjs";

export const SIMULATION_EVENTS = [
  `email|Email|Inbound email (Mailpit)|SMTP :${PORTS.smtp}`,
  "conversation|Support|Live customer conversation|/quills-public/:ws/support/conversations",
  "voice|Channels|Twilio Voice call|/quills-public/signed/channels/voice/:id/twilio",
  "whatsapp|Channels|Meta WhatsApp message|/quills-public/signed/channels/meta/:id/webhook",
  "sms|Channels|Twilio SMS message|/quills-public/signed/channels/twilio-sms/:id/webhook",
  "discord|Channels|Discord Ed25519 interaction|/quills-public/signed/channels/discord/:id/interactions",
  "billing-credits|Billing|Creem AI credits (+1,000)|/api/billing/webhook (ai_replies_1000)",
].map((r) => {
  const [value, category, label, hint] = r.split("|");
  return { value, label, hint, category };
});
export const VALID_SIMULATION_EVENTS = SIMULATION_EVENTS.map((e) => e.value);
const CHANNELS = new Set(["voice", "whatsapp", "sms", "discord"]);
const fail = (status, summary, detail = "", hint = "") =>
  Object.assign(new Error(summary), { sim: true, status, detail, hint });

export function sendMailpitSmtpEmail(opts) {
  const { host = "127.0.0.1", port = PORTS.smtp, from, to, subject } = opts;
  const steps = [
    [220, "EHLO localhost\r\n"],
    [250, `MAIL FROM:<${from}>\r\n`],
    [250, `RCPT TO:<${to}>\r\n`],
    [250, "DATA\r\n"],
    [354, P.formatSmtpMessage(opts)],
    [250, "QUIT\r\n"],
    [221, null],
  ];
  return new Promise((resolve, reject) => {
    let i = 0;
    let buf = "";
    let ended = false;
    const sock = connect({ host, port });
    const end = (err, val) => {
      if (ended) return;
      ended = true;
      sock.destroy();
      return err ? reject(err) : resolve(val);
    };
    const ms = opts.timeoutMs ?? 3000;
    sock.setTimeout(ms, () => end(new Error(`SMTP timeout (${host}:${port})`)));
    sock.once("error", end);
    sock.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const lines = buf.split("\r\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!/^\d{3} /.test(line)) continue;
        const [expect, send] = steps[i++] ?? [];
        if (!expect) return;
        if (Number(line.slice(0, 3)) !== expect) {
          return end(new Error(`SMTP expected ${expect}, got: ${line}`));
        }
        if (send) sock.write(send);
        else end(null, { host, port, from, to, subject, responseCode: 250 });
      }
    });
  });
}

function readEnv(root, env, key) {
  if (env[key]?.trim()) return env[key].trim();
  const f = join(root, ".env");
  return existsSync(f) ? parseEnv(readFileSync(f, "utf8"))[key]?.trim() : "";
}

async function snippet(r) {
  try {
    return (await r.text()).slice(0, 140);
  } catch {
    return "";
  }
}

function apiClient(ctx) {
  const req = (path, o = {}) => {
    const headers = { Origin: ctx.apiBase };
    if (o.cookie) headers.Cookie = o.cookie;
    const init = { method: o.method ?? "GET", headers };
    if (o.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(o.body);
    }
    return ctx.fetchFn(`${ctx.apiBase}${path}`, init);
  };
  const signIn = async (email) => {
    const body = { email, password: ctx.password };
    const r = await req("/api/auth/sign-in/email", { method: "POST", body });
    if (!r.ok) return null;
    const h = r.headers;
    const raw = h?.getSetCookie?.() ?? [h?.get?.("set-cookie")].filter(Boolean);
    const out = raw.map((c) => c.split(";")[0]?.trim()).filter(Boolean);
    return out.join("; ") || null;
  };
  return { req, signIn };
}

async function simConversation(ctx, api) {
  if (!ctx.password) throw fail(401, "Missing demo password", "", "Run start.");
  const cookie =
    (await api.signIn(DEMO_ACCOUNTS.customer)) ||
    (await api.signIn(DEMO_ACCOUNTS.teammate));
  if (!cookie) throw fail(401, "Demo sign-in failed", ctx.apiBase, "Seed DB.");
  const path = `/api/quills-public/${ctx.workspaceId}/support/conversations`;
  const body = P.buildConversationPayload(ctx);
  const r = await api.req(path, { method: "POST", cookie, body });
  if (!r.ok) throw fail(r.status, `HTTP ${r.status}`, await snippet(r), path);
  const d = await r.json();
  const info = `${d.conversation?.id ?? "ok"} / ${d.message?.id ?? "ok"}`;
  return [r.status, "Created live customer conversation", info, "Check Inbox."];
}

async function simChannel(ch, ctx, api) {
  if (!ctx.password) throw fail(401, "Missing demo password", "", "Run start.");
  const cookie = await api.signIn(DEMO_ACCOUNTS.teammate);
  if (!cookie) throw fail(401, "Teammate sign-in failed", "", "Seed DB.");
  const base = `/api/quills/${ctx.workspaceId}/channels`;
  const path = ch === "voice" ? `${base}/voice/config` : `${base}/messaging`;
  const g = await api.req(path, { cookie });
  if (!g.ok) throw fail(g.status, `Config HTTP ${g.status}`, path, "Seed DB.");
  const raw = await g.json();
  let cfg = ch === "voice" ? raw : raw.items?.find((x) => x.channel === ch);
  const isDisc = ch === "discord";
  const dKey = ctx.secret || ctx.env.SIMULATOR_DISCORD_PRIVATE_KEY;
  const dBody = P.buildDiscordInteractionPayload(ctx);
  const discord = isDisc
    ? P.generateDiscordPingRequest({ privateKey: dKey, body: dBody })
    : null;
  const secret = isDisc
    ? discord.publicKeyHex
    : P.resolveChannelSecret(ch, ctx.secret, ctx.env);
  if (ctx.setupTestSecret) {
    const put = ch === "voice" ? path : `${path}/${ch}`;
    const body = P.buildChannelSecretUpdate(ch, cfg, secret);
    const p = await api.req(put, { method: "PUT", cookie, body });
    if (!p.ok) throw fail(p.status, "Secret setup failed", await snippet(p));
    cfg = await p.json();
  } else if (!cfg?.webhookUrl || !(isDisc ? dKey : cfg.hasCredentials)) {
    const h = "Pass --setup-test-secret or confirm in interactive mode.";
    throw fail(412, `${ch} has no sealed webhook secret`, "secrets: null", h);
  }
  const fullUrl = `${ctx.apiBase}/api${cfg.webhookUrl}`;
  const reqArgs = { ...ctx, channel: ch, fullUrl, secret, discord };
  const req = P.buildSignedChannelHttpRequest(reqArgs);
  const init = { method: "POST", headers: req.headers, body: req.rawBody };
  const r = await ctx.fetchFn(fullUrl, init);
  const out = await snippet(r);
  if (!r.ok) {
    const h = r.status === 401 ? "Re-run with --setup-test-secret." : fullUrl;
    throw fail(r.status, `Webhook rejected (${r.status})`, out || fullUrl, h);
  }
  const ping = isDisc && !ctx.messageText?.trim();
  const h = ping ? "Ed25519 PING verified ({ type: 1 })." : "Check Inbox.";
  return [r.status, `Delivered ${ch} webhook`, `${fullUrl} -> ${out}`, h];
}

async function simBilling(ctx) {
  const sec = ctx.secret || readEnv(ctx.root, ctx.env, "CREEM_WEBHOOK_SECRET");
  const h = "Set CREEM_WEBHOOK_SECRET, CREEM_API_KEY, KANEO_CLOUD=true.";
  if (!sec) throw fail(412, "CREEM_WEBHOOK_SECRET unset", "Signing needed.", h);
  const envProd = readEnv(ctx.root, ctx.env, "CREEM_PRODUCT_AI_REPLIES_1000");
  const productId = envProd || "prod_sim_ai_replies_1000";
  const payload = P.buildBillingCreditsPayload({ ...ctx, productId });
  const body = JSON.stringify(payload);
  const url = `${ctx.apiBase}/api/billing/webhook`;
  const sig = P.signCreemPayload(sec, body);
  const headers = {
    "Content-Type": "application/json",
    "creem-signature": sig,
  };
  const r = await ctx.fetchFn(url, { method: "POST", headers, body });
  const out = await snippet(r);
  if (!r.ok) {
    const m = r.status === 404 ? "Billing disabled (404)" : `HTTP ${r.status}`;
    throw fail(r.status, m, out || url, h);
  }
  const info = `${payload.id} -> ${out}`;
  return [r.status, "Delivered Creem ai_replies_1000", info, "+1,000 credits."];
}

export async function runSimulation(eventId, opts = {}) {
  const env = opts.env ?? process.env;
  const root = opts.root ?? process.cwd();
  const base = opts.apiBaseUrl || resolveApiBaseUrl(env);
  const apiBase = base.endsWith("/") ? base.slice(0, -1) : base;
  const creds = readLocalCredentials({ root, env });
  const password = opts.dbConfig?.demoPassword || creds.demoPassword || null;
  const workspaceId = opts.workspaceId ?? WORKSPACE;
  const fetchFn = opts.fetchFn ?? fetch;
  const ctx = { ...opts, env, root, apiBase, workspaceId, fetchFn, password };
  try {
    if (!VALID_SIMULATION_EVENTS.includes(eventId)) {
      const valid = VALID_SIMULATION_EVENTS.join(", ");
      throw fail(400, `Unknown event "${eventId}"`, valid, "Pick valid event.");
    }
    let res;
    if (eventId === "email") {
      const host = ctx.smtpHost || "127.0.0.1";
      const port = ctx.smtpPort || PORTS.smtp;
      const mail = P.buildEmailPayload(ctx);
      const s = await sendMailpitSmtpEmail({ host, port, ...mail });
      const inbox = `http://127.0.0.1:${PORTS.inbox}`;
      res = [250, `Delivered email (${host}:${port})`, `"${s.subject}"`, inbox];
    } else if (eventId === "conversation") {
      res = await simConversation(ctx, apiClient(ctx));
    } else if (CHANNELS.has(eventId)) {
      res = await simChannel(eventId, ctx, apiClient(ctx));
    } else res = await simBilling(ctx);
    const [status, summary, detail = "", hint = ""] = res;
    return { ok: true, eventId, status, summary, detail, hint };
  } catch (err) {
    const sim = Boolean(err?.sim);
    const status = sim ? err.status : 0;
    const summary = sim ? err.message : `Unreachable (${eventId})`;
    const detail = sim ? err.detail : String(err?.message ?? err);
    const hint = sim ? err.hint : "Run `pnpm dev:cli start`.";
    return { ok: false, eventId, status, summary, detail, hint };
  }
}

export function formatSimulationNote(r) {
  const s = r.ok ? "OK" : "FAILED";
  const rows = [
    `Event:   ${r.eventId}`,
    `Status:  ${s} (${r.status})`,
    `Summary: ${r.summary}`,
    r.detail && `Detail:  ${r.detail}`,
    r.hint && `Next:    ${r.hint}`,
  ];
  return rows.filter(Boolean).join("\n");
}

export async function promptSimulator(opts = {}) {
  const workspaceId = opts.workspaceId ?? WORKSPACE;
  const options = SIMULATION_EVENTS.map((e) => ({
    value: e.value,
    label: `[${e.category}] ${e.label}`,
    hint: e.hint,
  }));
  options.push({ value: "back", label: "Back" });
  const chosen = await select({ message: "Simulate event", options });
  if (isCancel(chosen) || chosen === "back") return null;
  const ask = () => text({ message: "Custom message (optional)" });
  const custom = chosen === "billing-credits" ? "" : await ask();
  if (isCancel(custom)) return null;
  const messageText = custom || "";
  const spin = spinner();
  spin.start(`Running "${chosen}" simulation...`);
  let res = await runSimulation(chosen, { ...opts, workspaceId, messageText });
  spin.stop(res.ok ? "Simulation delivered." : "Simulation needs action.");
  const retry =
    !res.ok && CHANNELS.has(chosen) && [412, 401].includes(res.status);
  if (retry) {
    const msg = `Seal local secret on ${workspaceId} and retry ${chosen}?`;
    const ok = await confirm({ message: msg, initialValue: true });
    if (!isCancel(ok) && ok) {
      spin.start(`Sealing secret & sending ${chosen} webhook...`);
      const next = { ...opts, workspaceId, messageText, setupTestSecret: true };
      res = await runSimulation(chosen, next);
      spin.stop(res.ok ? "Signed webhook delivered." : "Simulation failed.");
    }
  }
  const title = res.ok ? "Simulation Result" : "Simulation Report";
  printNote(formatSimulationNote(res), title);
  return res;
}
