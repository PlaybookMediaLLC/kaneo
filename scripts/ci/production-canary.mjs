#!/usr/bin/env node
import { randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import { performance } from "node:perf_hooks";
import tls from "node:tls";
import { pathToFileURL } from "node:url";

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_HEALTH_MS = 2_000;
const DEFAULT_MIN_TLS_DAYS = 14;
const DEFAULT_PORTAL_PATH = "/portal";
const DEFAULT_STATUS_PATH = "/status";
const DEFAULT_WS_PATH = "/api/ws/user";
const ACCEPTABLE_WS_STATUSES = new Set([101, 401, 403]);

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

function normalizePath(raw, fallback) {
  if (raw === undefined) return fallback;
  const trimmed = String(raw).trim();
  if (!trimmed) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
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

async function probeEndpoint(
  url,
  { timeoutMs, expectHtml = false, maxMs, label = "Response" },
) {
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
        error: `${label} did not contain HTML document`,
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

export function probeWebSocketHandshake(
  origin,
  { wsPath = DEFAULT_WS_PATH, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  if (!wsPath) {
    return Promise.resolve({
      ok: true,
      skipped: true,
      reason: "ws probe disabled",
    });
  }
  const target = new URL(wsPath, origin);
  const transport = target.protocol === "https:" ? https : http;
  const started = performance.now();
  const wsKey = randomBytes(16).toString("base64");

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const req = transport.request(target, {
      method: "GET",
      headers: {
        connection: "Upgrade",
        upgrade: "websocket",
        "sec-websocket-version": "13",
        "sec-websocket-key": wsKey,
        origin,
        "user-agent": "kaneo-production-canary/1.0",
      },
      timeout: timeoutMs,
    });

    req.on("upgrade", (res, socket) => {
      const latencyMs = Number((performance.now() - started).toFixed(1));
      socket.destroy();
      const status = res.statusCode ?? 101;
      finish({
        ok: ACCEPTABLE_WS_STATUSES.has(status),
        path: wsPath,
        status,
        latencyMs,
        error: ACCEPTABLE_WS_STATUSES.has(status)
          ? null
          : `Unexpected WebSocket upgrade HTTP ${status}`,
      });
    });

    req.on("response", (res) => {
      const latencyMs = Number((performance.now() - started).toFixed(1));
      res.resume();
      const status = res.statusCode ?? null;
      const ok = status !== null && ACCEPTABLE_WS_STATUSES.has(status);
      finish({
        ok,
        path: wsPath,
        status,
        latencyMs,
        error: ok
          ? null
          : `Unexpected WebSocket handshake HTTP ${status ?? "unknown"} (expected 101/401/403)`,
      });
    });

    req.on("timeout", () => {
      req.destroy(new Error(`WebSocket handshake timed out (${timeoutMs}ms)`));
    });

    req.on("error", (err) => {
      finish({
        ok: false,
        path: wsPath,
        status: null,
        latencyMs: Number((performance.now() - started).toFixed(1)),
        error: err instanceof Error ? err.message : String(err),
      });
    });

    req.end();
  });
}

function collectFailures(checks, paths) {
  const failures = [];
  if (!checks.tls.ok) failures.push(`TLS: ${checks.tls.error}`);
  if (!checks.health.ok)
    failures.push(`Health (/api/health): ${checks.health.error}`);
  if (checks.web && !checks.web.ok) {
    failures.push(`Web (/): ${checks.web.error}`);
  }
  if (checks.portal && !checks.portal.ok) {
    failures.push(`Portal (${paths.portal}): ${checks.portal.error}`);
  }
  if (checks.status && !checks.status.ok) {
    failures.push(`Status (${paths.status}): ${checks.status.error}`);
  }
  if (checks.websocket && !checks.websocket.ok) {
    failures.push(`WebSocket (${paths.ws}): ${checks.websocket.error}`);
  }
  return failures;
}

export async function runProductionCanary(
  rawUrl,
  {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxHealthMs = DEFAULT_MAX_HEALTH_MS,
    minTlsDays = DEFAULT_MIN_TLS_DAYS,
    skipTls = false,
    healthOnly = false,
    portalPath = DEFAULT_PORTAL_PATH,
    statusPath = DEFAULT_STATUS_PATH,
    wsPath = DEFAULT_WS_PATH,
    skipWs = false,
  } = {},
) {
  const origin = normalizeBaseUrl(rawUrl);
  if (!origin) {
    return { ok: true, skipped: true, reason: "No target URL configured." };
  }
  const paths = {
    portal: normalizePath(portalPath, DEFAULT_PORTAL_PATH),
    status: normalizePath(statusPath, DEFAULT_STATUS_PATH),
    ws: skipWs ? "" : normalizePath(wsPath, DEFAULT_WS_PATH),
  };

  const tlsResult = skipTls
    ? { ok: true, skipped: true }
    : await checkTlsCertificate(origin, { minDays: minTlsDays, timeoutMs });
  const health = await probeEndpoint(`${origin}/api/health`, {
    timeoutMs,
    maxMs: maxHealthMs,
    label: "Health response",
  });

  if (healthOnly) {
    const checks = { tls: tlsResult, health };
    const failures = collectFailures(checks, paths);
    return {
      ok: failures.length === 0,
      skipped: false,
      origin,
      checkedAt: new Date().toISOString(),
      checks,
      failures,
    };
  }

  const [web, portal, status, websocket] = await Promise.all([
    probeEndpoint(`${origin}/`, {
      timeoutMs,
      expectHtml: true,
      label: "Root response",
    }),
    paths.portal
      ? probeEndpoint(`${origin}${paths.portal}`, {
          timeoutMs,
          expectHtml: true,
          label: "Portal response",
        })
      : Promise.resolve({ ok: true, skipped: true }),
    paths.status
      ? probeEndpoint(`${origin}${paths.status}`, {
          timeoutMs,
          expectHtml: true,
          label: "Status response",
        })
      : Promise.resolve({ ok: true, skipped: true }),
    probeWebSocketHandshake(origin, { wsPath: paths.ws, timeoutMs }),
  ]);

  const checks = { tls: tlsResult, health, web, portal, status, websocket };
  const failures = collectFailures(checks, paths);
  return {
    ok: failures.length === 0,
    skipped: false,
    origin,
    checkedAt: new Date().toISOString(),
    checks,
    failures,
  };
}

async function runWithRetries(rawUrl, options, attempts, retryDelayMs) {
  let report;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    report = await runProductionCanary(rawUrl, options);
    if (report.ok || attempt === attempts) {
      return { ...report, attempt, attempts };
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  }
  return report;
}

async function main() {
  const args = process.argv.slice(2);
  const healthOnly =
    args.includes("--health-only") || process.env.CANARY_HEALTH_ONLY === "1";
  const positional = args.find((arg) => !arg.startsWith("--"));
  const rawUrl = positional || process.env.CANARY_TARGET_URL || "";
  const attempts = Math.max(1, Number(process.env.CANARY_ATTEMPTS || 1));
  const retryDelayMs = Math.max(
    0,
    Number(process.env.CANARY_RETRY_DELAY_MS || 5_000),
  );
  const report = await runWithRetries(
    rawUrl,
    {
      timeoutMs: Number(process.env.CANARY_TIMEOUT_MS || DEFAULT_TIMEOUT_MS),
      maxHealthMs: Number(
        process.env.CANARY_MAX_HEALTH_MS || DEFAULT_MAX_HEALTH_MS,
      ),
      minTlsDays: Number(
        process.env.CANARY_MIN_TLS_DAYS || DEFAULT_MIN_TLS_DAYS,
      ),
      healthOnly,
      portalPath: process.env.CANARY_PORTAL_PATH,
      statusPath: process.env.CANARY_STATUS_PATH,
      wsPath: process.env.CANARY_WS_PATH,
      skipWs: process.env.CANARY_SKIP_WS === "1",
    },
    attempts,
    retryDelayMs,
  );
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
