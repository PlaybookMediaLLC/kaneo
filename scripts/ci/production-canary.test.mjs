import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { normalizeBaseUrl, runProductionCanary } from "./production-canary.mjs";

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

test("normalizeBaseUrl adds https scheme to bare domains and rejects non-http protocols", () => {
  assert.equal(
    normalizeBaseUrl("app.kaneo.example"),
    "https://app.kaneo.example",
  );
  assert.equal(
    normalizeBaseUrl("https://app.kaneo.example/path"),
    "https://app.kaneo.example",
  );
  assert.equal(normalizeBaseUrl("  "), null);
  assert.throws(() => normalizeBaseUrl("ftp://example.com"));
});

test("runProductionCanary skips cleanly when no URL is configured", async () => {
  const res = await runProductionCanary("");
  assert.equal(res.ok, true);
  assert.equal(res.skipped, true);
});

test("runProductionCanary passes against healthy /api/health and HTML / endpoints", async () => {
  const srv = await startServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    res.writeHead(200, { "content-type": "text/html" });
    res.end("<!doctype html><html><body>Kaneo</body></html>");
  });
  try {
    const res = await runProductionCanary(srv.url, { maxHealthMs: 2000 });
    assert.equal(res.ok, true);
    assert.equal(res.checks.health.status, 200);
    assert.equal(res.checks.web.status, 200);
    assert.deepEqual(res.failures, []);
  } finally {
    await srv.close();
  }
});

test("runProductionCanary fails when /api/health returns 503 or / returns non-HTML", async () => {
  const srv = await startServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(503, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "degraded" }));
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("maintenance");
  });
  try {
    const res = await runProductionCanary(srv.url);
    assert.equal(res.ok, false);
    assert.equal(res.failures.length, 2);
    assert.ok(res.failures.some((f) => f.includes("HTTP 503")));
    assert.ok(res.failures.some((f) => f.includes("HTML")));
  } finally {
    await srv.close();
  }
});
