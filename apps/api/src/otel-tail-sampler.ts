import { type Context, SpanStatusCode } from "@opentelemetry/api";
import type {
  ReadableSpan,
  Span,
  SpanProcessor,
} from "@opentelemetry/sdk-trace-base";

const DEFAULT_SLOW_THRESHOLD_MS = 1_000;
const MAX_BUFFERED_TRACES = 2_048;
const MAX_SPANS_PER_TRACE = 128;

interface TraceBuffer {
  spans: ReadableSpan[];
  keep: boolean;
  updatedAt: number;
}

function traceIdMatchesRatio(traceId: string, ratio: number): boolean {
  if (ratio <= 0) return false;
  if (ratio >= 1) return true;
  if (traceId.length < 16) return false;
  // Deterministic ratio decision on the low 32 bits of the trace ID.
  const value = Number.parseInt(traceId.slice(-8), 16);
  if (!Number.isFinite(value)) return false;
  return value / 0xffffffff < ratio;
}

function spanDurationMs(span: ReadableSpan): number {
  const [sec, nano] = span.duration;
  return sec * 1_000 + nano / 1_000_000;
}

function isErrorOrSlowSpan(
  span: ReadableSpan,
  slowThresholdMs: number,
): boolean {
  if (span.status.code === SpanStatusCode.ERROR) return true;
  if (spanDurationMs(span) >= slowThresholdMs) return true;
  const httpStatus = span.attributes["http.response.status_code"];
  return typeof httpStatus === "number" && httpStatus >= 500;
}

/**
 * Memory-bounded tail-sampling SpanProcessor:
 * - Deterministically head-selected traces bypass buffering immediately.
 * - All other traces buffer until the local root span finishes; if ANY span in
 *   the trace errored (status ERROR or HTTP >= 500) or exceeded the slow
 *   threshold, the full child+root waterfall is flushed to the downstream
 *   BatchSpanProcessor. Otherwise it is dropped.
 */
export class TailSamplingSpanProcessor implements SpanProcessor {
  private readonly traces = new Map<string, TraceBuffer>();

  constructor(
    private readonly next: SpanProcessor,
    private readonly sampleRatio: number,
    private readonly slowThresholdMs = DEFAULT_SLOW_THRESHOLD_MS,
  ) {}

  onStart(span: Span, parentContext: Context): void {
    this.next.onStart(span, parentContext);
  }

  onEnd(span: ReadableSpan): void {
    const traceId = span.spanContext().traceId;
    if (!traceId) return;

    if (traceIdMatchesRatio(traceId, this.sampleRatio)) {
      this.next.onEnd(span);
      return;
    }

    const buffer = this.getOrCreateBuffer(traceId);
    if (isErrorOrSlowSpan(span, this.slowThresholdMs)) {
      buffer.keep = true;
    }
    buffer.updatedAt = Date.now();
    if (buffer.spans.length < MAX_SPANS_PER_TRACE) {
      buffer.spans.push(span);
    }

    const isLocalRoot =
      !span.parentSpanContext || span.parentSpanContext.isRemote;
    if (!isLocalRoot) return;

    this.traces.delete(traceId);
    if (buffer.keep) {
      for (const buffered of buffer.spans) {
        this.next.onEnd(buffered);
      }
    }
  }

  async forceFlush(): Promise<void> {
    this.flushKept();
    await this.next.forceFlush();
  }

  async shutdown(): Promise<void> {
    this.flushKept();
    await this.next.shutdown();
  }

  private getOrCreateBuffer(traceId: string): TraceBuffer {
    const existing = this.traces.get(traceId);
    if (existing) return existing;
    if (this.traces.size >= MAX_BUFFERED_TRACES) {
      const oldestKey = this.traces.keys().next().value;
      if (oldestKey !== undefined) this.traces.delete(oldestKey);
    }
    const created: TraceBuffer = {
      spans: [],
      keep: false,
      updatedAt: Date.now(),
    };
    this.traces.set(traceId, created);
    return created;
  }

  private flushKept(): void {
    for (const [traceId, buffer] of this.traces.entries()) {
      this.traces.delete(traceId);
      if (!buffer.keep) continue;
      for (const buffered of buffer.spans) {
        this.next.onEnd(buffered);
      }
    }
  }
}
