import { metrics } from "@opentelemetry/api";
import { registerTools, type ToolRegistrar } from "@kaneo/mcp/tools";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { z } from "zod";
import { withSpan } from "../otel";
import { applyClassifiedErrorToSpan, classifyApiError } from "../otel-errors";

export type McpToolRegistrar = ToolRegistrar;

type ShapeToolServer = {
  registerTool(
    name: string,
    config: {
      description: string;
      inputSchema: z.ZodRawShape;
      annotations?: { readOnlyHint?: boolean };
    },
    callback: (args: unknown) => Promise<CallToolResult>,
  ): unknown;
};

function recordMcpToolMetrics(
  name: string,
  outcome: "ok" | "tool_error" | "exception",
  durationMs: number,
): void {
  const meter = metrics.getMeter("albus-api");
  const attrs = { "mcp.tool.name": name, "mcp.tool.outcome": outcome };
  meter
    .createCounter("albus.mcp.tool.calls", {
      description: "Total MCP tool invocations by tool name and outcome",
    })
    .add(1, attrs);
  meter
    .createHistogram("albus.mcp.tool.duration", {
      description: "MCP tool execution duration in milliseconds",
      unit: "ms",
    })
    .record(durationMs, attrs);
}

export function toMcpToolRegistrar(server: ShapeToolServer): McpToolRegistrar {
  return {
    registerTool: (name, config, callback) =>
      server.registerTool(
        name,
        {
          description: config.description,
          inputSchema: config.inputSchema.shape,
          ...(config.annotations ? { annotations: config.annotations } : {}),
        },
        (args) =>
          withSpan(
            `mcp.tool ${name}`,
            {
              "mcp.tool.name": name,
              "mcp.tool.read_only": Boolean(config.annotations?.readOnlyHint),
            },
            async (span) => {
              const startedAt = performance.now();
              let outcome: "ok" | "tool_error" | "exception" = "ok";
              try {
                const result = await callback(args);
                if (result.isError) {
                  outcome = "tool_error";
                  span.setAttribute("mcp.tool.is_error", true);
                }
                return result;
              } catch (error) {
                outcome = "exception";
                applyClassifiedErrorToSpan(span, classifyApiError(error));
                throw error;
              } finally {
                const durationMs =
                  Math.round((performance.now() - startedAt) * 100) / 100;
                span.setAttribute("albus.duration_ms", durationMs);
                recordMcpToolMetrics(name, outcome, durationMs);
              }
            },
          ),
      ),
  };
}

class ApiClient {
  readonly usingApiKey = false;
  constructor(
    private baseUrl: string,
    private token: string,
  ) {}

  async json<T = unknown>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${this.token}`);
    if (init?.body != null && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const res = await fetch(url, {
      ...init,
      headers,
      signal: init?.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000),
    });

    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    if (!res.ok) {
      let detail: string;
      if (
        typeof body === "object" &&
        body !== null &&
        "message" in body &&
        typeof (body as { message: unknown }).message === "string"
      ) {
        detail = (body as { message: string }).message;
      } else if (typeof body === "string" && body.length > 0) {
        detail = body.length > 500 ? `${body.slice(0, 500)}…` : body;
      } else {
        detail = `HTTP ${res.status}`;
      }
      const code =
        typeof body === "object" &&
        body !== null &&
        "code" in body &&
        typeof (body as { code: unknown }).code === "string"
          ? ` (${(body as { code: string }).code})`
          : "";
      throw new Error(`${path}: ${detail}${code}`);
    }
    return body as T;
  }
}

export function registerMcpTools(
  server: McpToolRegistrar,
  baseUrl: string,
  token: string,
): void {
  registerTools(server, { client: new ApiClient(baseUrl, token) });
}
