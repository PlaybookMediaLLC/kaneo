import { randomUUID } from "node:crypto";
import { createLogger, runWithLogContext, setLogContext } from "@kaneo/logger";
import {
  type Span,
  SpanKind,
  SpanStatusCode,
  metrics,
  trace,
} from "@opentelemetry/api";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { routePath } from "hono/route";
import type { AppEnvironment } from "../api-environment";
import { emitOtelLog, getTracer, safeErrorType } from "../otel";
import { isHealthProbePath } from "../otel-config";

const SAFE_REQUEST_ID_RE = /^[\x21-\x7E]{1,128}$/;

const apiLogger = createLogger({
  base: {
    service_name: process.env.OTEL_SERVICE_NAME?.trim() || "albus-api",
  },
});

function resolveRequestId(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (trimmed && SAFE_REQUEST_ID_RE.test(trimmed)) {
    return trimmed;
  }
  return randomUUID();
}

function recordHttpMetrics(
  method: string,
  route: string,
  status: number,
  durationMs: number,
): void {
  const meter = metrics.getMeter("albus-api");
  const attrs = {
    "http.request.method": method,
    "http.route": route,
    "http.response.status_code": status,
  };
  meter
    .createCounter("albus.http.server.requests", {
      description:
        "Total HTTP API requests served by method, route, and status",
    })
    .add(1, attrs);
  meter
    .createHistogram("albus.http.server.duration", {
      description: "HTTP API request duration in milliseconds",
      unit: "ms",
    })
    .record(durationMs, attrs);
}

function emitAccessLog(
  method: string,
  route: string,
  status: number,
  durationMs: number,
  requestId: string,
): void {
  const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
  const attrs = {
    method,
    route,
    status,
    duration_ms: durationMs,
    request_id: requestId,
  };
  apiLogger[level](attrs, "http_request");
  emitOtelLog(level, "http_request", attrs);
}

function finalizeSpanAndLog(
  c: Context<AppEnvironment>,
  span: Span | undefined,
  requestId: string,
  startedAt: number,
  caughtError: unknown,
): void {
  const method = c.req.method;
  const rawPath = c.req.path;
  const matchedRoute = routePath(c) || rawPath;
  const status = caughtError ? 500 : c.res.status;
  const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;

  c.header("X-Request-ID", requestId);
  if (span) {
    span.setAttribute("http.route", matchedRoute);
    span.setAttribute("http.response.status_code", status);
    span.updateName(`${method} ${matchedRoute}`);
    if (status >= 500) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${status}` });
    }
  }
  setLogContext({ route: matchedRoute });

  if (!isHealthProbePath(rawPath) || status >= 400) {
    recordHttpMetrics(method, matchedRoute, status, durationMs);
    emitAccessLog(method, matchedRoute, status, durationMs, requestId);
  }
}

async function runRequestOnSpan(
  c: Context<AppEnvironment>,
  next: () => Promise<void>,
  span: Span | undefined,
  requestId: string,
  startedAt: number,
): Promise<void> {
  span?.setAttribute("http.request.method", c.req.method);
  span?.setAttribute("http.request_id", requestId);
  if (c.req.path.startsWith("/api/mcp")) {
    span?.setAttribute("albus.surface", "mcp");
  }
  let caughtError: unknown;
  try {
    await next();
  } catch (error) {
    caughtError = error;
    span?.setAttribute("error.type", safeErrorType(error));
    span?.setStatus({
      code: SpanStatusCode.ERROR,
      message: safeErrorType(error),
    });
    throw error;
  } finally {
    finalizeSpanAndLog(c, span, requestId, startedAt, caughtError);
  }
}

/**
 * Root Hono observability middleware:
 * - Propagates/generates `X-Request-ID` and enters `@kaneo/logger` ALS context.
 * - Enriches the active OTel HTTP server span (or creates one if none exists)
 *   with low-cardinality `http.route`, `http.request.method`, status code, and
 *   request correlation ID, updating span name to `<METHOD> <http.route>`.
 * - Emits OTel HTTP server RED metrics and structured logs (stdout JSON +
 *   Axiom OTLP logs) correlated with `trace_id` and `span_id`.
 */
export function otelRequestMiddleware() {
  return createMiddleware<AppEnvironment>(async (c, next) => {
    const requestId = resolveRequestId(c.req.header("x-request-id"));
    const startedAt = performance.now();
    return runWithLogContext({ request_id: requestId }, async () => {
      const existingSpan = trace.getActiveSpan();
      if (existingSpan || isHealthProbePath(c.req.path)) {
        await runRequestOnSpan(c, next, existingSpan, requestId, startedAt);
        return;
      }
      await getTracer().startActiveSpan(
        `${c.req.method} ${c.req.path}`,
        { kind: SpanKind.SERVER },
        async (span) => {
          try {
            await runRequestOnSpan(c, next, span, requestId, startedAt);
          } finally {
            span.end();
          }
        },
      );
    });
  });
}

/**
 * Attaches the authenticated user ID (and optional workspace key) onto the
 * active OTel span and `@kaneo/logger` request context.
 */
export function enrichRequestTelemetry(
  userId: string | undefined,
  workspaceKey?: string,
): void {
  const activeSpan = trace.getActiveSpan();
  if (userId) activeSpan?.setAttribute("albus.user_id", userId);
  if (workspaceKey)
    activeSpan?.setAttribute("albus.workspace_id", workspaceKey);
  try {
    setLogContext({
      ...(userId ? { user_id: userId } : {}),
      ...(workspaceKey ? { workspace_key: workspaceKey } : {}),
    });
  } catch {
    // No active log context outside HTTP requests (e.g. unit tests).
  }
}
