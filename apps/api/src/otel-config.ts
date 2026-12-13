import {
  AlwaysOffSampler,
  AlwaysOnSampler,
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
  type Sampler,
} from "@opentelemetry/sdk-trace-base";
import { readAppVersion } from "./app-version";
import { resolveFileSecret } from "./utils/file-secret";
import { isSensitiveOutboundRequest } from "./utils/sensitive-outbound";

const DEFAULT_SERVICE_NAME = "albus-api";
const DEFAULT_AXIOM_ENDPOINT = "https://api.axiom.co";
const DEFAULT_TRACES_DATASET = "albus-traces";
const DEFAULT_LOGS_DATASET = "albus-logs";
const DEFAULT_METRICS_DATASET = "albus-metrics";
const DEFAULT_SAMPLE_RATIO = 0.01;

export interface OtelConfig {
  readonly serviceName: string;
  readonly serviceVersion: string;
  readonly environment: string;
  readonly axiomApiToken?: string;
  readonly axiomEndpoint: string;
  readonly axiomTracesDataset: string;
  readonly axiomLogsDataset: string;
  readonly axiomMetricsDataset: string;
  readonly otlpEndpoint?: string;
  readonly tracesSampleRatio: number;
  readonly logsEnabled: boolean;
}

function trimmedOr(raw: string | undefined, fallback: string): string {
  const value = raw?.trim();
  return value ? value : fallback;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function parseSampleRatio(raw: string | undefined): number {
  if (!raw || raw.trim() === "") return DEFAULT_SAMPLE_RATIO;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return DEFAULT_SAMPLE_RATIO;
  }
  return parsed;
}

function parseLogsEnabled(raw: string | undefined): boolean {
  const normalized = raw?.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0";
}

function defaultResolveToken(env: NodeJS.ProcessEnv): string | undefined {
  if (env.AXIOM_API_TOKEN) return env.AXIOM_API_TOKEN;
  return env === process.env ? resolveFileSecret("AXIOM_API_TOKEN") : undefined;
}

export function buildOtelConfig(
  env: NodeJS.ProcessEnv = process.env,
  resolveToken: () => string | undefined = () => defaultResolveToken(env),
): OtelConfig {
  const axiomApiToken = resolveToken()?.trim() || undefined;
  const rawOtlp = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();

  return {
    serviceName: trimmedOr(env.OTEL_SERVICE_NAME, DEFAULT_SERVICE_NAME),
    serviceVersion: trimmedOr(env.SENTRY_RELEASE, readAppVersion() || "0.0.0"),
    environment: trimmedOr(
      env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
      "production",
    ),
    axiomApiToken,
    axiomEndpoint: stripTrailingSlash(
      trimmedOr(env.AXIOM_OTLP_ENDPOINT, DEFAULT_AXIOM_ENDPOINT),
    ),
    axiomTracesDataset: trimmedOr(
      env.AXIOM_TRACES_DATASET,
      DEFAULT_TRACES_DATASET,
    ),
    axiomLogsDataset: trimmedOr(env.AXIOM_LOGS_DATASET, DEFAULT_LOGS_DATASET),
    axiomMetricsDataset: trimmedOr(
      env.AXIOM_METRICS_DATASET,
      DEFAULT_METRICS_DATASET,
    ),
    otlpEndpoint: rawOtlp ? stripTrailingSlash(rawOtlp) : undefined,
    tracesSampleRatio: parseSampleRatio(env.OTEL_TRACES_SAMPLER_ARG),
    logsEnabled: parseLogsEnabled(env.OTEL_LOGS_ENABLED),
  };
}

export function buildSampler(ratio: number): Sampler {
  if (ratio <= 0) {
    return new ParentBasedSampler({ root: new AlwaysOffSampler() });
  }
  if (ratio >= 1) {
    return new ParentBasedSampler({ root: new AlwaysOnSampler() });
  }
  return new ParentBasedSampler({
    root: new TraceIdRatioBasedSampler(ratio),
  });
}

export function isHealthProbePath(pathname: string | undefined): boolean {
  return pathname === "/api/health" || pathname === "/api/ready";
}

export function shouldIgnoreOutgoingUrl(
  rawUrl: string | undefined,
  axiomOrigin: string,
): boolean {
  if (isSensitiveOutboundRequest()) return true;
  if (!rawUrl) return false;
  return rawUrl.startsWith(axiomOrigin);
}
