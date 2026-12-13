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
import { emitOtelLog, getTracer } from "../otel";
import { isHealthProbePath } from "../otel-config";
import { applyClassifiedErrorToSpan, classifyApiError } from "../otel-errors";

const SAFE_REQUEST_ID_RE = /^[\x21-\x7E]{1,128}$/;
const SLOW_REQUEST_THRESHOLD_MS = 1_000;

const apiLogger = createLogger({
  base: {
    service_name: process.env.OTEL_SERVICE_NAME?.trim() || "albus-api",
  },
});

function resolveRequestId(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (trimmed && SAFE_REQUEST_ID_RE.test(trimmed)) return trimmed;
  return randomUUID();
}

function classifySurface(path: string): string {
  if (path.startsWith("/api/mcp")) return "mcp";
  if (path.startsWith("/api/auth")) return "auth";
  if (path.startsWith("/api/quills")) return "quills";
  if (path.startsWith("/api/billing")) return "billing";
  if (path.includes("/webhook")) return "webhooks";
  if (path.startsWith("/api/public")) return "public";
  return "api";
}

function recordHttpMetrics(
  method: string,
  route: string,
  status: number,
  surface: string,
  durationMs: number,
): void {
  const meter = metrics.getMeter("albus-api");
  const attrs = {
    "http.request.method": method,
    "http.route": route,
    "http.response.status_code": status,
    "albus.surface": surface,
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

function extractRouteEntityIds(c: Context<AppEnvironment>): {
  workspaceId?: string;
  projectId?: string;
  taskId?: string;
} {
  const params = c.req.param();
  return {
    workspaceId: params.workspaceId || params.workspace_id || undefined,
    projectId: params.projectId || params.project_id || undefined,
    taskId: params.taskId || params.task_id || undefined,
  };
}

function attachEntityAttributes(
  span: Span | undefined,
  ids: ReturnType<typeof extractRouteEntityIds>,
): void {
  if (ids.workspaceId) {
    span?.setAttribute("albus.workspace_id", ids.workspaceId);
    setLogContext({ workspace_key: ids.workspaceId });
  }
  if (ids.projectId) span?.setAttribute("albus.project_id", ids.projectId);
  if (ids.taskId) span?.setAttribute("albus.task_id", ids.taskId);
}

interface AccessLogEntry {
  readonly c: Context<AppEnvironment>;
  readonly route: string;
  readonly status: number;
  readonly surface: string;
  readonly durationMs: number;
  readonly requestId: string;
  readonly ids: ReturnType<typeof extractRouteEntityIds>;
}

function emitAccessLog(entry: AccessLogEntry): void {
  const slow = entry.durationMs >= SLOW_REQUEST_THRESHOLD_MS;
  const level =
    entry.status >= 500
      ? "error"
      : entry.status >= 400 || slow
        ? "warn"
        : "info";
  const ua = entry.c.req.header("user-agent")?.slice(0, 160);
  const attrs = {
    method: entry.c.req.method,
    route: entry.route,
    status: entry.status,
    status_class: `${Math.floor(entry.status / 100)}xx`,
    surface: entry.surface,
    duration_ms: entry.durationMs,
    slow_request: slow,
    request_id: entry.requestId,
    workspace_id: entry.ids.workspaceId,
    project_id: entry.ids.projectId,
    user_agent: ua,
  };
  apiLogger[level](attrs, "http_request");
  emitOtelLog(level, "http_request", attrs);
}

interface FinalizeRequestInput {
  readonly c: Context<AppEnvironment>;
  readonly span: Span | undefined;
  readonly requestId: string;
  readonly surface: string;
  readonly startedAt: number;
  readonly caughtError: unknown;
}

function finalizeSpanAndLog(input: FinalizeRequestInput): void {
  const { c, span, requestId, surface, startedAt, caughtError } = input;
  const method = c.req.method;
  const rawPath = c.req.path;
  const matchedRoute = routePath(c) || rawPath;
  const status = caughtError ? 500 : c.res.status;
  const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
  const ids = extractRouteEntityIds(c);

  c.header("X-Request-ID", requestId);
  if (span) {
    span.setAttribute("http.route", matchedRoute);
    span.setAttribute("http.response.status_code", status);
    span.setAttribute("albus.duration_ms", durationMs);
    if (durationMs >= SLOW_REQUEST_THRESHOLD_MS) {
      span.setAttribute("albus.slow_request", true);
    }
    span.updateName(`${method} ${matchedRoute}`);
    if (status >= 500) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${status}` });
    }
  }
  setLogContext({ route: matchedRoute });
  attachEntityAttributes(span, ids);

  if (!isHealthProbePath(rawPath) || status >= 400) {
    recordHttpMetrics(method, matchedRoute, status, surface, durationMs);
    emitAccessLog({
      c,
      route: matchedRoute,
      status,
      surface,
      durationMs,
      requestId,
      ids,
    });
  }
}

async function runRequestOnSpan(
  c: Context<AppEnvironment>,
  next: () => Promise<void>,
  span: Span | undefined,
  requestId: string,
  startedAt: number,
): Promise<void> {
  const surface = classifySurface(c.req.path);
  span?.setAttribute("http.request.method", c.req.method);
  span?.setAttribute("http.request_id", requestId);
  span?.setAttribute("albus.surface", surface);
  let caughtError: unknown;
  try {
    await next();
  } catch (error) {
    caughtError = error;
    applyClassifiedErrorToSpan(span, classifyApiError(error));
    throw error;
  } finally {
    finalizeSpanAndLog({ c, span, requestId, surface, startedAt, caughtError });
  }
}

/**
 * Root Hono observability middleware:
 * - Propagates/generates `X-Request-ID` and enters `@kaneo/logger` ALS context.
 * - Enriches active OTel HTTP spans with route, surface, workspace/project IDs,
 *   slow-request flag, and classified error attributes.
 * - Emits OTel RED metrics and correlated stdout + Axiom OTLP access logs.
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
