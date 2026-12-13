import { Hono } from "hono";
import { describe, expect, it } from "vite-plus/test";
import type { AppEnvironment } from "../api-environment";
import { enrichRequestTelemetry, otelRequestMiddleware } from "./otel";

describe("otelRequestMiddleware", () => {
  it("propagates X-Request-ID and wraps matched routes cleanly", async () => {
    const app = new Hono<AppEnvironment>();
    app.use("*", otelRequestMiddleware());
    app.get("/api/tasks/:id", (c) => {
      enrichRequestTelemetry("user-123", "ws-456");
      return c.json({ id: c.req.param("id") });
    });

    const res = await app.request("/api/tasks/task-42", {
      headers: { "x-request-id": "req-abc-123" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-ID")).toBe("req-abc-123");
  });

  it("generates a safe X-Request-ID when omitted or malformed", async () => {
    const app = new Hono<AppEnvironment>();
    app.use("*", otelRequestMiddleware());
    app.get("/api/health", (c) => c.json({ status: "ok" }));

    const res = await app.request("/api/health", {
      headers: { "x-request-id": "bad header with spaces" },
    });
    expect(res.status).toBe(200);
    const generated = res.headers.get("X-Request-ID");
    expect(generated).toBeTruthy();
    expect(generated).not.toBe("bad header with spaces");
  });
});
