import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { SpanStatusCode, metrics } from "@opentelemetry/api";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { HTTPException } from "hono/http-exception";
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  buildOtelConfig,
  emitOtelLog,
  initOtel,
  parseSampleRatio,
  shouldIgnoreOutgoingUrl,
  shutdownOtel,
  withSpan,
} from "./otel";
import { classifyApiError } from "./otel-errors";
import { TailSamplingSpanProcessor } from "./otel-tail-sampler";
import { withoutOutboundTelemetry } from "./utils/sensitive-outbound";

describe("otel configuration and Axiom export", () => {
  afterEach(async () => {
    await shutdownOtel(2_000);
  });

  it("uses albus-* datasets, 0.01 sampling, and logs enabled by default", () => {
    const cfg = buildOtelConfig({}, () => undefined);
    expect(cfg.serviceName).toBe("albus-api");
    expect(cfg.axiomEndpoint).toBe("https://api.axiom.co");
    expect(cfg.axiomTracesDataset).toBe("albus-traces");
    expect(cfg.axiomLogsDataset).toBe("albus-logs");
    expect(cfg.axiomMetricsDataset).toBe("albus-metrics");
    expect(cfg.tracesSampleRatio).toBe(0.01);
    expect(cfg.logsEnabled).toBe(true);
  });

  it("parses sample ratios safely and falls back to 0.01 on invalid values", () => {
    expect(parseSampleRatio(undefined)).toBe(0.01);
    expect(parseSampleRatio("0.01")).toBe(0.01);
    expect(parseSampleRatio("1")).toBe(1);
    expect(parseSampleRatio("0")).toBe(0);
    expect(parseSampleRatio("2")).toBe(0.01);
    expect(parseSampleRatio("-0.5")).toBe(0.01);
    expect(parseSampleRatio("invalid")).toBe(0.01);
  });

  it("suppresses outgoing telemetry for sensitive requests and Axiom self-calls", () => {
    expect(
      shouldIgnoreOutgoingUrl(
        "https://api.axiom.co/v1/traces",
        "https://api.axiom.co",
      ),
    ).toBe(true);
    expect(
      shouldIgnoreOutgoingUrl(
        "https://api.github.com/repos/org/repo",
        "https://api.axiom.co",
      ),
    ).toBe(false);
    const ignoredInsideSensitive = withoutOutboundTelemetry(() =>
      shouldIgnoreOutgoingUrl(
        "https://hooks.slack.com/services/T00/B00/secret",
        "https://api.axiom.co",
      ),
    );
    expect(ignoredInsideSensitive).toBe(true);
  });

  it("skips initialization for --migrate runs and when unconfigured", () => {
    expect(
      initOtel({ AXIOM_API_TOKEN: "xaat-test" }, [
        "node",
        "index.js",
        "--migrate",
      ]),
    ).toBeNull();
    expect(initOtel({}, ["node", "index.js"])).toBeNull();
  });

  it("exports OTLP traces, logs, and metrics to Axiom endpoints with dataset headers", async () => {
    const received: Array<{
      path: string;
      auth: string | undefined;
      dataset: string | undefined;
      metricsDataset: string | undefined;
    }> = [];

    const server = createServer((req, res) => {
      req.resume();
      req.on("end", () => {
        received.push({
          path: req.url ?? "",
          auth: req.headers.authorization,
          dataset: req.headers["x-axiom-dataset"] as string | undefined,
          metricsDataset: req.headers["x-axiom-metrics-dataset"] as
            | string
            | undefined,
        });
        res.writeHead(200, { "content-type": "application/json" });
        res.end("{}");
      });
    });

    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const runtime = initOtel(
        {
          AXIOM_API_TOKEN: "xaat-unit-test",
          AXIOM_OTLP_ENDPOINT: baseUrl,
          AXIOM_TRACES_DATASET: "albus-traces",
          AXIOM_LOGS_DATASET: "albus-logs",
          AXIOM_METRICS_DATASET: "albus-metrics",
          OTEL_TRACES_SAMPLER_ARG: "1",
          OTEL_LOGS_ENABLED: "true",
        },
        ["node", "index.js"],
      );
      expect(runtime).not.toBeNull();

      await withSpan("test.operation", { "albus.test": true }, async () => {
        emitOtelLog("info", "test.log", { area: "unit" });
        metrics
          .getMeter("albus-api")
          .createCounter("albus.test.counter")
          .add(1, { area: "unit" });
      });

      await shutdownOtel(5_000);

      const traceReq = received.find((r) => r.path === "/v1/traces");
      const logReq = received.find((r) => r.path === "/v1/logs");
      const metricReq = received.find((r) => r.path === "/v1/metrics");

      expect(traceReq).toMatchObject({
        auth: "Bearer xaat-unit-test",
        dataset: "albus-traces",
      });
      expect(logReq).toMatchObject({
        auth: "Bearer xaat-unit-test",
        dataset: "albus-logs",
      });
      expect(metricReq).toMatchObject({
        auth: "Bearer xaat-unit-test",
        metricsDataset: "albus-metrics",
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("classifies HTTP, Postgres SQLSTATE, timeout, and Zod errors with repo-relative frames", () => {
    expect(classifyApiError(new HTTPException(503))).toMatchObject({
      errorType: "HTTP_503",
      errorCategory: "upstream",
      retryable: true,
      statusCode: 503,
    });
    expect(classifyApiError(new HTTPException(401))).toMatchObject({
      errorType: "HTTP_401",
      errorCategory: "auth",
      retryable: false,
      statusCode: 401,
    });

    const uniqueErr = Object.assign(new Error("duplicate key"), {
      code: "23505",
    });
    expect(classifyApiError(uniqueErr)).toMatchObject({
      errorType: "PG_23505",
      errorCategory: "database",
      retryable: false,
      pgCode: "23505",
    });

    const deadlockErr = new Error("query failed", {
      cause: Object.assign(new Error("deadlock detected"), { code: "40P01" }),
    });
    expect(classifyApiError(deadlockErr)).toMatchObject({
      errorType: "PG_40P01",
      errorCategory: "database",
      retryable: true,
      pgCode: "40P01",
    });
    expect(classifyApiError(deadlockErr).topFrame).toMatch(
      /^apps\/api\/src\/otel\.test\.ts:\d+$/,
    );

    const timeoutErr = new Error("timed out");
    timeoutErr.name = "TimeoutError";
    expect(classifyApiError(timeoutErr)).toMatchObject({
      errorType: "TimeoutError",
      errorCategory: "timeout",
      retryable: true,
    });

    const zodErr = new Error("invalid input");
    zodErr.name = "ZodError";
    expect(classifyApiError(zodErr)).toMatchObject({
      errorType: "ZodError",
      errorCategory: "validation",
      retryable: false,
    });
  });

  it("tail-samples fast healthy traces while preserving 100% of error trace waterfalls", async () => {
    const exporter = new InMemorySpanExporter();
    const tail = new TailSamplingSpanProcessor(
      new SimpleSpanProcessor(exporter),
      0,
      60_000,
    );
    const provider = new NodeTracerProvider({ spanProcessors: [tail] });
    const tracer = provider.getTracer("test");

    tracer.startActiveSpan("http.ok", (root) => {
      tracer.startActiveSpan("db.ok", (child) => {
        child.end();
      });
      root.end();
    });

    tracer.startActiveSpan("http.fail", (root) => {
      tracer.startActiveSpan("db.fail", (child) => {
        child.setStatus({ code: SpanStatusCode.ERROR, message: "PG_40P01" });
        child.end();
      });
      root.end();
    });

    await provider.forceFlush();
    const exportedNames = exporter.getFinishedSpans().map((s) => s.name);
    await provider.shutdown();
    expect(exportedNames).toEqual(
      expect.arrayContaining(["http.fail", "db.fail"]),
    );
    expect(exportedNames).toHaveLength(2);
  });
});
