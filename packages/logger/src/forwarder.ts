import type pino from "pino";

export type ForwardedLogRecord = {
  readonly level: string;
  readonly msg: string;
  readonly fields: Record<string, string | number | boolean>;
};

export type LogForwarder = (record: ForwardedLogRecord) => void;

let activeForwarder: LogForwarder | null = null;

/**
 * Registers a process-wide callback invoked with every already-redacted
 * warn/error/fatal log record emitted to default stdout. Used by `@kaneo/api`
 * to bridge structured application logs into Axiom OTLP logs without
 * duplicating Pino's redaction logic.
 */
export function setLogForwarder(forwarder: LogForwarder | null): void {
  activeForwarder = forwarder;
}

const FORWARDED_LEVELS = new Set(["warn", "error", "fatal"]);

const SKIP_KEYS = new Set(["level", "time", "msg"]);

function isPrimitiveLogValue(
  value: unknown,
): value is string | number | boolean {
  const t = typeof value;
  return t === "string" || t === "number" || t === "boolean";
}

function extractPrimitiveFields(
  parsed: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const fields: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!SKIP_KEYS.has(key) && isPrimitiveLogValue(value)) {
      fields[key] = value;
    }
  }
  return fields;
}

function forwardRedactedLine(chunk: string): void {
  const forwarder = activeForwarder;
  if (!forwarder) return;
  try {
    const parsed = JSON.parse(chunk) as Record<string, unknown>;
    const level = typeof parsed.level === "string" ? parsed.level : "";
    if (!FORWARDED_LEVELS.has(level)) return;
    const msg = typeof parsed.msg === "string" ? parsed.msg : "app_log";
    forwarder({ level, msg, fields: extractPrimitiveFields(parsed) });
  } catch {
    // Ignore non-JSON lines; stdout already received the write.
  }
}

export function createForwardingStdoutDestination(): pino.DestinationStream {
  return {
    write(chunk: string): void {
      process.stdout.write(chunk);
      forwardRedactedLine(chunk);
    },
  };
}
