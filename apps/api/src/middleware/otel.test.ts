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

  it("handles route entity parameters and error responses without breaking response semantics", async () => {
    const app = new Hono<AppEnvironment>();
    app.use("*", otelRequestMiddleware());
    app.get("/api/workspaces/:workspaceId/projects/:projectId", (c) =>
      c.json({
        workspaceId: c.req.param("workspaceId"),
        projectId: c.req.param("projectId"),
      }),
    );
    app.get("/api/mcp/fail", () => {
      throw new Error("boom");
    });
    app.onError((_err, c) => c.json({ error: "internal" }, 500));

    const okRes = await app.request("/api/workspaces/ws-1/projects/proj-9");
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({
      workspaceId: "ws-1",
      projectId: "proj-9",
    });

    const errRes = await app.request("/api/mcp/fail");
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get("X-Request-ID")).toBeTruthy();
  });
});
