import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import * as clack from "@clack/prompts";
import { AI_DEFAULTS, aiEnv, isPortInUse, PORTS } from "../dev-demo/lib.mjs";
import { aiFile, readEnv } from "../dev-demo/secrets.mjs";
import { printNote } from "./format.mjs";

const p = (id, label, hint, baseUrl, model, emb = "", key = null) => ({
  id,
  label,
  hint,
  baseUrl,
  model,
  embeddingModel: emb,
  defaultApiKey: key,
  requiresApiKey: key === null,
});

const D = AI_DEFAULTS;
export const AI_PROVIDER_PRESETS = {
  openrouter: p(
    "openrouter",
    "OpenRouter",
    "Claude Sonnet 5.5",
    D.QUILLS_AI_BASE_URL,
    D.QUILLS_AI_MODEL,
    D.QUILLS_AI_EMBEDDING_MODEL,
  ),
  openai: p(
    "openai",
    "OpenAI",
    "gpt-4.1-mini",
    "https://api.openai.com/v1",
    "gpt-4.1-mini",
    "text-embedding-3-small",
  ),
  anthropic: p(
    "anthropic",
    "Anthropic",
    "claude-sonnet-4-5",
    "https://api.anthropic.com/v1",
    "claude-sonnet-4-5",
  ),
  ollama: p(
    "ollama",
    "Local Ollama",
    "llama3.2 ($0 local)",
    "http://127.0.0.1:11434/v1",
    "llama3.2",
    "",
    "ollama-local",
  ),
  off: p("off", "Disable AI", "Clear QUILLS_AI_API_KEY", "", "", "", ""),
};

const PRESETS = Object.values(AI_PROVIDER_PRESETS);
const trimUrl = (u) =>
  String(u || "")
    .trim()
    .replace(/\/+$/, "");

function cleanVal(v, field) {
  const s = String(v ?? "").trim();
  if (/[\r\n]/.test(s)) throw new Error(`Invalid newline in ${field}`);
  return s;
}

export function maskApiKey(apiKey) {
  const key = String(apiKey ?? "").trim();
  if (!key) return "unset";
  return key.length <= 10
    ? "configured"
    : `${key.slice(0, 3)}...${key.slice(-4)}`;
}

function detectProvider(baseUrl) {
  const norm = trimUrl(baseUrl).toLowerCase();
  const hit = PRESETS.find(
    (x) => x.baseUrl && trimUrl(x.baseUrl).toLowerCase() === norm,
  );
  return hit ? hit.id : norm ? "custom" : "off";
}

export function readAiConfigStatus({ filePath = aiFile } = {}) {
  const eff = aiEnv(readEnv(filePath));
  return {
    enabled: Boolean(eff),
    provider: eff ? detectProvider(eff.QUILLS_AI_BASE_URL) : "off",
    baseUrl: eff?.QUILLS_AI_BASE_URL ?? null,
    model: eff?.QUILLS_AI_MODEL ?? null,
    embeddingModel: eff?.QUILLS_AI_EMBEDDING_MODEL || null,
    filePath,
    keyPreview: maskApiKey(eff?.QUILLS_AI_API_KEY),
  };
}

export function writeAiConfig(cfg = {}, { filePath = aiFile } = {}) {
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const it = AI_PROVIDER_PRESETS[cfg.provider] || null;
  const off =
    cfg.enabled === false ||
    cfg.provider === "off" ||
    (!cfg.apiKey && !it?.defaultApiKey);
  const lines = off
    ? ["# Albus local AI configuration (disabled)", "QUILLS_AI_API_KEY="]
    : [
        "# Albus local AI configuration",
        `QUILLS_AI_API_KEY=${cleanVal(cfg.apiKey || it?.defaultApiKey, "apiKey")}`,
        `QUILLS_AI_BASE_URL=${cleanVal(cfg.baseUrl || it?.baseUrl || D.QUILLS_AI_BASE_URL, "baseUrl")}`,
        `QUILLS_AI_MODEL=${cleanVal(cfg.model || it?.model || D.QUILLS_AI_MODEL, "model")}`,
        `QUILLS_AI_EMBEDDING_MODEL=${cleanVal(cfg.embeddingModel ?? it?.embeddingModel ?? "", "embeddingModel")}`,
      ];
  writeFileSync(filePath, `${lines.join("\n")}\n`, { mode: 0o600 });
  chmodSync(filePath, 0o600);
  return readAiConfigStatus({ filePath });
}

export async function testAiProviderConnection(opts) {
  const { baseUrl, apiKey, fetchFn = fetch, timeoutMs = 5000 } = opts;
  const base = trimUrl(baseUrl);
  let parsed;
  try {
    parsed = new URL(base);
  } catch {
    return { ok: false, status: 0, message: "Invalid provider base URL" };
  }
  if (!["http:", "https:"].includes(parsed.protocol))
    return { ok: false, status: 0, message: "Base URL must use http/https" };
  const headers = { Accept: "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
    if (parsed.hostname.endsWith("anthropic.com")) {
      headers["x-api-key"] = apiKey;
      headers["anthropic-version"] = "2023-06-01";
    }
  }
  try {
    const res = await fetchFn(`${base}/models`, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const authErr = res.status === 401 || res.status === 403;
    const lbl = res.ok ? "Connected" : authErr ? "Auth failed" : "Error";
    return {
      ok: res.ok,
      status: res.status,
      message: `${lbl} (HTTP ${res.status})`,
    };
  } catch (err) {
    const raw =
      err?.name === "TimeoutError"
        ? `Timed out after ${Math.round(timeoutMs / 1000)}s`
        : String(err?.message || "Connection failed");
    const msg =
      apiKey?.length >= 4 ? raw.split(apiKey).join("[redacted]") : raw;
    return { ok: false, status: 0, message: msg };
  }
}

async function runCheck(opts) {
  const spin = clack.spinner();
  spin.start(`Testing ${trimUrl(opts.baseUrl)}/models...`);
  const res = await testAiProviderConnection(opts);
  if (res.ok) spin.stop(res.message);
  else spin.error(res.message);
  return res;
}

async function remindRestart(isApiRunning) {
  const up = isApiRunning
    ? await isApiRunning()
    : await isPortInUse(PORTS.api, "127.0.0.1");
  if (up)
    clack.log.warn(
      `API runs on :${PORTS.api} — restart \`pnpm dev:demo\` to apply.`,
    );
  else clack.log.info("Start `pnpm dev:demo` to apply updated AI config.");
}

async function promptPreset(item, st, existingKey) {
  const same = st.enabled && st.provider === item.id;
  let apiKey = item.defaultApiKey || "";
  if (item.requiresApiKey) {
    const msg = same
      ? `${item.label} key (blank keeps ${st.keyPreview})`
      : `${item.label} API key`;
    const val = await clack.password({
      message: msg,
      validate: (v) =>
        !String(v || "").trim() && !same ? "API key required." : undefined,
    });
    if (clack.isCancel(val)) return null;
    apiKey = String(val || "").trim() || existingKey;
  }
  const model = await clack.text({
    message: "Default model",
    initialValue: same && st.model ? st.model : item.model,
    validate: (v) => (String(v || "").trim() ? undefined : "Model required."),
  });
  if (clack.isCancel(model)) return null;
  const emb = item.embeddingModel;
  return {
    provider: item.id,
    apiKey,
    baseUrl: item.baseUrl,
    model: String(model).trim(),
    embeddingModel: emb,
  };
}

export async function promptAiConfig(opts = {}) {
  const { filePath = aiFile, fetchFn = fetch, isApiRunning } = opts;
  const st = readAiConfigStatus({ filePath });
  const summary = `Status: ${st.enabled ? "enabled" : "disabled"} | Provider: ${st.provider}\nBase URL: ${st.baseUrl || "(unset)"}\nModel: ${st.model || "(unset)"} | Key: ${st.keyPreview}\nConfig: ${st.filePath}`;
  printNote(summary, "AI Provider Configuration");
  const options = PRESETS.map(({ id, label, hint }) => ({
    value: id,
    label,
    hint,
  }));
  if (st.enabled)
    options.push({
      value: "test",
      label: "Test connection",
      hint: st.keyPreview,
    });
  options.push({ value: "back", label: "Back" });
  const choice = await clack.select({
    message: "Select AI provider or action",
    initialValue: st.enabled ? st.provider : "openrouter",
    options,
  });
  if (clack.isCancel(choice) || choice === "back")
    return { changed: false, status: st };
  const key = readEnv(filePath).QUILLS_AI_API_KEY || "";
  if (choice === "test") {
    const tested = await runCheck({
      baseUrl: st.baseUrl,
      apiKey: key,
      fetchFn,
    });
    return { changed: false, tested, status: st };
  }
  if (choice === "off") {
    const updated = writeAiConfig(
      { provider: "off", enabled: false },
      { filePath },
    );
    clack.log.success("AI disabled (QUILLS_AI_API_KEY cleared).");
    await remindRestart(isApiRunning);
    return { changed: true, status: updated };
  }
  const input = await promptPreset(AI_PROVIDER_PRESETS[choice], st, key);
  if (!input) return { changed: false, status: st };
  const doTest = await clack.confirm({
    message: "Test connectivity now?",
    initialValue: true,
  });
  if (clack.isCancel(doTest)) return { changed: false, status: st };
  if (doTest && !(await runCheck({ ...input, fetchFn })).ok) {
    const ok = await clack.confirm({
      message: "Test failed. Save anyway?",
      initialValue: false,
    });
    if (clack.isCancel(ok) || !ok) return { changed: false, status: st };
  }
  const updated = writeAiConfig(input, { filePath });
  clack.log.success(
    `Saved ${AI_PROVIDER_PRESETS[choice].label} (${updated.keyPreview}).`,
  );
  await remindRestart(isApiRunning);
  return { changed: true, status: updated };
}
