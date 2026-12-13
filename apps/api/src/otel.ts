import { setLogForwarder } from "@kaneo/logger";
import {
  type Attributes,
  type Span,
  SpanKind,
  SpanStatusCode,
  context,
  metrics,
  propagation,
  trace,
} from "@opentelemetry/api";
import { logs as logsApi, SeverityNumber } from "@opentelemetry/api-logs";
import {
  CompositePropagator,
  W3CBaggagePropagator,
  W3CTraceContextPropagator,
} from "@opentelemetry/core";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { IORedisInstrumentation } from "@opentelemetry/instrumentation-ioredis";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import {
  resourceFromAttributes,
  type Resource,
} from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";
import {
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  AlwaysOffSampler,
  AlwaysOnSampler,
  BatchSpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";
import {
  buildOtelConfig,
  isHealthProbePath,
  parseSampleRatio,
  shouldIgnoreOutgoingUrl,
  type OtelConfig,
} from "./otel-config";
import { TailSamplingSpanProcessor } from "./otel-tail-sampler";

export {
  buildOtelConfig,
  parseSampleRatio,
  shouldIgnoreOutgoingUrl,
  type OtelConfig,
};

const METRICS_EXPORT_INTERVAL_MS = 30_000;
const EXPORT_TIMEOUT_MS = 10_000;

interface OtelRuntime {
  readonly tracerProvider: NodeTracerProvider;
  readonly meterProvider: MeterProvider;
  readonly loggerProvider?: LoggerProvider;
  readonly unregisterInstrumentations: () => void;
  readonly config: OtelConfig;
}

let activeRuntime: OtelRuntime | null = null;

function createTracerProvider(
  resource: Resource,
  config: OtelConfig,
): NodeTracerProvider {
  const exporter = config.axiomApiToken
    ? new OTLPTraceExporter({
        url: `${config.axiomEndpoint}/v1/traces`,
        headers: {
          Authorization: `Bearer ${config.axiomApiToken}`,
          "X-Axiom-Dataset": config.axiomTracesDataset,
        },
        timeoutMillis: EXPORT_TIMEOUT_MS,
      })
    : new OTLPTraceExporter({
        url: `${config.otlpEndpoint}/v1/traces`,
        timeoutMillis: EXPORT_TIMEOUT_MS,
      });

  const propagator = new CompositePropagator({
    propagators: [new W3CTraceContextPropagator(), new W3CBaggagePropagator()],
  });
  const batchProcessor = new BatchSpanProcessor(exporter, {
    maxQueueSize: 2048,
    maxExportBatchSize: 256,
    scheduledDelayMillis: 5_000,
    exportTimeoutMillis: EXPORT_TIMEOUT_MS,
  });
  const useTailSampling =
    config.tracesSampleRatio > 0 && config.tracesSampleRatio < 1;
  const spanProcessor = useTailSampling
    ? new TailSamplingSpanProcessor(batchProcessor, config.tracesSampleRatio)
    : batchProcessor;
  const provider = new NodeTracerProvider({
    resource,
    sampler:
      config.tracesSampleRatio <= 0
        ? new AlwaysOffSampler()
        : new AlwaysOnSampler(),
    spanProcessors: [spanProcessor],
  });
  provider.register({ propagator });
  propagation.setGlobalPropagator(propagator);
  return provider;
}

function createMeterProvider(
  resource: Resource,
  config: OtelConfig,
): MeterProvider {
  const exporter = config.axiomApiToken
    ? new OTLPMetricExporter({
        url: `${config.axiomEndpoint}/v1/metrics`,
        headers: {
          Authorization: `Bearer ${config.axiomApiToken}`,
          "X-Axiom-Metrics-Dataset": config.axiomMetricsDataset,
        },
        timeoutMillis: EXPORT_TIMEOUT_MS,
      })
    : new OTLPMetricExporter({
        url: `${config.otlpEndpoint}/v1/metrics`,
        timeoutMillis: EXPORT_TIMEOUT_MS,
      });

  const provider = new MeterProvider({
    resource,
    readers: [
      new PeriodicExportingMetricReader({
        exporter,
        exportIntervalMillis: METRICS_EXPORT_INTERVAL_MS,
        exportTimeoutMillis: EXPORT_TIMEOUT_MS,
      }),
    ],
  });
  metrics.setGlobalMeterProvider(provider);
  return provider;
}

function createLoggerProvider(
  resource: Resource,
  config: OtelConfig,
): LoggerProvider | undefined {
  if (!config.logsEnabled) return undefined;
  const exporter = config.axiomApiToken
    ? new OTLPLogExporter({
        url: `${config.axiomEndpoint}/v1/logs`,
        headers: {
          Authorization: `Bearer ${config.axiomApiToken}`,
          "X-Axiom-Dataset": config.axiomLogsDataset,
        },
        timeoutMillis: EXPORT_TIMEOUT_MS,
      })
    : new OTLPLogExporter({
        url: `${config.otlpEndpoint}/v1/logs`,
        timeoutMillis: EXPORT_TIMEOUT_MS,
      });

  const provider = new LoggerProvider({
    resource,
    processors: [
      new BatchLogRecordProcessor(exporter, {
        maxQueueSize: 1024,
        maxExportBatchSize: 128,
        scheduledDelayMillis: 2_000,
        exportTimeoutMillis: EXPORT_TIMEOUT_MS,
      }),
    ],
  });
  logsApi.setGlobalLoggerProvider(provider);
  return provider;
}

function registerApiInstrumentations(
  tracerProvider: NodeTracerProvider,
  meterProvider: MeterProvider,
  axiomOrigin: string,
): () => void {
  return registerInstrumentations({
    tracerProvider,
    meterProvider,
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (req) =>
          isHealthProbePath(req.url?.split("?")[0]),
        ignoreOutgoingRequestHook: (req) => {
          const protocol = req.protocol ?? "https:";
          const host = req.hostname ?? req.host ?? "";
          const fullUrl = host
            ? `${protocol}//${host}${req.path ?? ""}`
            : undefined;
          return shouldIgnoreOutgoingUrl(fullUrl, axiomOrigin);
        },
      }),
      new UndiciInstrumentation({
        ignoreRequestHook: (req) =>
          shouldIgnoreOutgoingUrl(`${req.origin}${req.path}`, axiomOrigin),
      }),
      new PgInstrumentation({ enhancedDatabaseReporting: false }),
      new IORedisInstrumentation({
        dbStatementSerializer: (cmdName) => cmdName,
      }),
    ],
  });
}

/**
 * Bootstraps OpenTelemetry tracing, metrics, logs, and auto-instrumentations
 * (HTTP, Undici, PostgreSQL, IORedis) for `@kaneo/api`. Safe no-op when
 * running `--migrate` or when neither `AXIOM_API_TOKEN` nor
 * `OTEL_EXPORTER_OTLP_ENDPOINT` is configured.
 */
export function initOtel(
  env: NodeJS.ProcessEnv = process.env,
  argv: readonly string[] = process.argv,
): OtelRuntime | null {
  if (activeRuntime) return activeRuntime;
  if (argv.includes("--migrate") || env.VITEST === "true") {
    return null;
  }

  const config = buildOtelConfig(env);
  if (!config.axiomApiToken && !config.otlpEndpoint) {
    return null;
  }

  const resource = resourceFromAttributes({
    [ATTR_SERVICE_NAME]: config.serviceName,
    [ATTR_SERVICE_VERSION]: config.serviceVersion,
    "deployment.environment.name": config.environment,
    "deployment.environment": config.environment,
  });

  const tracerProvider = createTracerProvider(resource, config);
  const meterProvider = createMeterProvider(resource, config);
  const loggerProvider = createLoggerProvider(resource, config);
  const unregisterInstrumentations = registerApiInstrumentations(
    tracerProvider,
    meterProvider,
    config.axiomEndpoint,
  );

  if (loggerProvider) {
    setLogForwarder((record) => {
      // http_request is emitted directly by otelRequestMiddleware with full route attrs.
      if (record.msg === "http_request") return;
      const severity: OtelLogSeverity =
        record.level === "warn" ? "warn" : "error";
      emitOtelLog(severity, record.msg, record.fields);
    });
  }

  activeRuntime = {
    tracerProvider,
    meterProvider,
    loggerProvider,
    unregisterInstrumentations,
    config,
  };
  return activeRuntime;
}

export async function shutdownOtel(timeoutMs = 5_000): Promise<void> {
  const runtime = activeRuntime;
  activeRuntime = null;
  setLogForwarder(null);
  if (!runtime) return;

  runtime.unregisterInstrumentations();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.allSettled([
        runtime.tracerProvider.shutdown(),
        runtime.meterProvider.shutdown(),
        runtime.loggerProvider?.shutdown(),
      ]),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
        timer.unref();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function getTracer(scope = "albus-api") {
  return trace.getTracer(scope);
}

export function safeErrorType(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code.length > 0) return code;
    return error.name || "Error";
  }
  return typeof error;
}

export async function withSpan<T>(
  name: string,
  attributes: Attributes,
  fn: (span: Span) => Promise<T>,
  kind: SpanKind = SpanKind.INTERNAL,
): Promise<T> {
  return getTracer().startActiveSpan(
    name,
    { kind, attributes },
    async (span) => {
      try {
        return await fn(span);
      } catch (error) {
        span.setAttribute("error.type", safeErrorType(error));
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: safeErrorType(error),
        });
        throw error;
      } finally {
        span.end();
      }
    },
  );
}

export type OtelLogSeverity = "info" | "warn" | "error";

function mapSeverity(level: OtelLogSeverity): {
  severityNumber: SeverityNumber;
  severityText: string;
} {
  if (level === "warn") {
    return { severityNumber: SeverityNumber.WARN, severityText: "WARN" };
  }
  if (level === "error") {
    return { severityNumber: SeverityNumber.ERROR, severityText: "ERROR" };
  }
  return { severityNumber: SeverityNumber.INFO, severityText: "INFO" };
}

export function emitOtelLog(
  level: OtelLogSeverity,
  body: string,
  attributes: Record<string, string | number | boolean | undefined> = {},
): void {
  if (!activeRuntime?.loggerProvider) return;
  const { severityNumber, severityText } = mapSeverity(level);
  const cleanAttributes: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) cleanAttributes[key] = value;
  }
  logsApi.getLogger("albus-api").emit({
    severityNumber,
    severityText,
    body,
    attributes: cleanAttributes,
    context: context.active(),
  });
}
