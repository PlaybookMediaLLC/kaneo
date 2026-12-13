import { type Span, SpanStatusCode, trace } from "@opentelemetry/api";
import { HTTPException } from "hono/http-exception";
import { emitOtelLog } from "./otel";

export type ApiErrorCategory =
  | "auth"
  | "validation"
  | "not_found"
  | "conflict"
  | "rate_limit"
  | "database"
  | "timeout"
  | "upstream"
  | "internal";

export interface ClassifiedApiError {
  readonly errorType: string;
  readonly errorCategory: ApiErrorCategory;
  readonly retryable: boolean;
  readonly statusCode?: number;
  readonly pgCode?: string;
  readonly topFrame?: string;
}

const PG_TRANSIENT_PREFIXES = ["08", "40", "57"];

function extractPgCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
  const cause = (error as { cause?: unknown }).cause;
  return cause && cause !== error ? extractPgCode(cause) : undefined;
}

function extractTopFrame(error: unknown): string | undefined {
  if (!(error instanceof Error) || !error.stack) return undefined;
  for (const line of error.stack.split("\n").slice(1)) {
    const match = /.*\/((?:apps|packages)\/[^\s):]+:\d+)/.exec(line);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

function categoryForStatus(status: number): {
  category: ApiErrorCategory;
  retryable: boolean;
} {
  if (status === 401 || status === 403) {
    return { category: "auth", retryable: false };
  }
  if (status === 404) return { category: "not_found", retryable: false };
  if (status === 409) return { category: "conflict", retryable: false };
  if (status === 429) return { category: "rate_limit", retryable: true };
  if (status >= 400 && status < 500) {
    return { category: "validation", retryable: false };
  }
  if (status === 502 || status === 503 || status === 504) {
    return { category: "upstream", retryable: true };
  }
  return { category: "internal", retryable: false };
}

/**
 * Classifies runtime errors into low-cardinality triage attributes (category,
 * retryability, Postgres SQLSTATE code, and repo-relative top stack frame)
 * without ever exposing PII or raw SQL parameter values.
 */
export function classifyApiError(error: unknown): ClassifiedApiError {
  const topFrame = extractTopFrame(error);
  const pgCode = extractPgCode(error);

  if (error instanceof HTTPException) {
    const { category, retryable } = categoryForStatus(error.status);
    return {
      errorType: `HTTP_${error.status}`,
      errorCategory: category,
      retryable,
      statusCode: error.status,
      pgCode,
      topFrame,
    };
  }

  if (pgCode) {
    const retryable = PG_TRANSIENT_PREFIXES.some((p) => pgCode.startsWith(p));
    return {
      errorType: `PG_${pgCode}`,
      errorCategory: "database",
      retryable,
      pgCode,
      topFrame,
    };
  }

  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return {
        errorType: error.name,
        errorCategory: "timeout",
        retryable: true,
        topFrame,
      };
    }
    if (error.name === "ZodError") {
      return {
        errorType: "ZodError",
        errorCategory: "validation",
        retryable: false,
        topFrame,
      };
    }
    return {
      errorType: error.name || "Error",
      errorCategory: "internal",
      retryable: false,
      topFrame,
    };
  }

  return {
    errorType: typeof error,
    errorCategory: "internal",
    retryable: false,
  };
}

export function applyClassifiedErrorToSpan(
  span: Span | undefined,
  classified: ClassifiedApiError,
  statusMessage?: string,
): void {
  if (!span) return;
  span.setAttribute("error.type", classified.errorType);
  span.setAttribute("error.category", classified.errorCategory);
  span.setAttribute("error.retryable", classified.retryable);
  if (classified.pgCode) {
    span.setAttribute("db.response.status_code", classified.pgCode);
  }
  if (classified.topFrame) {
    span.setAttribute("error.top_frame", classified.topFrame);
  }
  span.setStatus({
    code: SpanStatusCode.ERROR,
    message: statusMessage ?? classified.errorType,
  });
}

export function recordApiErrorTelemetry(
  error: unknown,
  context: { method: string; path: string; status: number; event: string },
): void {
  const classified = classifyApiError(error);
  applyClassifiedErrorToSpan(
    trace.getActiveSpan(),
    classified,
    context.status >= 500 && classified.statusCode
      ? `HTTP ${context.status}`
      : classified.errorType,
  );
  emitOtelLog("error", context.event, {
    method: context.method,
    path: context.path,
    status: context.status,
    error_type: classified.errorType,
    error_category: classified.errorCategory,
    retryable: classified.retryable,
    pg_code: classified.pgCode,
    top_frame: classified.topFrame,
  });
}
