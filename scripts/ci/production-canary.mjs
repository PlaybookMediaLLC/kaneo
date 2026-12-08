#!/usr/bin/env node
import tls from "node:tls";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_HEALTH_MS = 2_000;
const DEFAULT_MIN_TLS_DAYS = 14;

export function normalizeBaseUrl(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const parsed = new URL(withScheme);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported canary protocol: ${parsed.protocol}`);
  }
  return parsed.origin;
}

export function checkTlsCertificate(
  origin,
  { minDays = DEFAULT_MIN_TLS_DAYS, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  const parsed = new URL(origin);
  if (parsed.protocol !== "https:") {
    return Promise.resolve({
      ok: true,
      skipped: true,
      reason: "non-https target",
    });
  }
  const port = parsed.port ? Number(parsed.port) : 443;
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: parsed.hostname,
        port,
        servername: parsed.hostname,
        rejectUnauthorized: true,
      },
      () => {
        const cert = socket.getPeerCertificate();
        socket.destroy();
        const validToMs = Date.parse(cert?.valid_to ?? "");
        if (!Number.isFinite(validToMs)) {
          resolve({ ok: false, error: "Unable to parse TLS valid_to date." });
          return;
        }
        const daysRemaining = Number(
          ((validToMs - Date.now()) / 86_400_000).toFixed(1),
        );
        resolve({
          ok: daysRemaining >= minDays,
          daysRemaining,
          validTo: cert.valid_to,
          error:
            daysRemaining < minDays
              ? `TLS certificate expires in ${daysRemaining} days (< ${minDays} day threshold).`
              : null,
        });
      },
    );
    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      resolve({
        ok: false,
        error: `TLS handshake timed out (${timeoutMs}ms).`,
      });
    });
    socket.on("error", (err) => {
      resolve({ ok: false, error: `TLS error: ${err.message}` });
    });
  });
}

async function probeEndpoint(url, { timeoutMs, expectHtml = false, maxMs }) {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": "kaneo-production-canary/1.0" },
    });
    const latencyMs = Number((performance.now() - started).toFixed(1));
    const body = await res.text();
    if (res.status !== 200) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        error: `HTTP ${res.status}`,
      };
    }
    if (maxMs && latencyMs > maxMs) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        error: `Latency ${latencyMs}ms exceeded ${maxMs}ms budget`,
      };
    }
    if (expectHtml && !/<html|<!doctype html/i.test(body)) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        error: "Root response did not contain HTML document",
      };
    }
    return { ok: true, status: res.status, latencyMs, error: null };
  } catch (err) {
    return {
      ok: false,
      status: null,
      latencyMs: Number((performance.now() - started).toFixed(1)),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runProductionCanary(
  rawUrl,
  {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxHealthMs = DEFAULT_MAX_HEALTH_MS,
    minTlsDays = DEFAULT_MIN_TLS_DAYS,
    skipTls = false,
  } = {},
) {
  const origin = normalizeBaseUrl(rawUrl);
  if (!origin) {
    return { ok: true, skipped: true, reason: "No target URL configured." };
  }
  const tlsResult = skipTls
    ? { ok: true, skipped: true }
    : await checkTlsCertificate(origin, { minDays: minTlsDays, timeoutMs });
  const health = await probeEndpoint(`${origin}/api/health`, {
    timeoutMs,
    maxMs: maxHealthMs,
  });
  const web = await probeEndpoint(`${origin}/`, {
    timeoutMs,
    expectHtml: true,
  });
  const failures = [];
  if (!tlsResult.ok) failures.push(`TLS: ${tlsResult.error}`);
  if (!health.ok) failures.push(`Health (/api/health): ${health.error}`);
  if (!web.ok) failures.push(`Web (/): ${web.error}`);
  return {
    ok: failures.length === 0,
    skipped: false,
    origin,
    checkedAt: new Date().toISOString(),
    checks: { tls: tlsResult, health, web },
    failures,
  };
}

async function main() {
  const rawUrl = process.argv[2] || process.env.CANARY_TARGET_URL || "";
  const report = await runProductionCanary(rawUrl, {
    timeoutMs: Number(process.env.CANARY_TIMEOUT_MS || DEFAULT_TIMEOUT_MS),
    maxHealthMs: Number(
      process.env.CANARY_MAX_HEALTH_MS || DEFAULT_MAX_HEALTH_MS,
    ),
    minTlsDays: Number(process.env.CANARY_MIN_TLS_DAYS || DEFAULT_MIN_TLS_DAYS),
  });
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
