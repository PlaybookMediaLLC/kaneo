import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import test from "node:test";
import {
  normalizeBaseUrl,
  probeWebSocketHandshake,
  runProductionCanary,
} from "./production-canary.mjs";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function startServer(handler, onUpgrade) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    if (onUpgrade) {
      server.on("upgrade", onUpgrade);
    }
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => done());
            server.closeAllConnections?.();
          }),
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

test("runProductionCanary passes against healthy /api/health, HTML /, /portal, /status and 401 WS handshake", async () => {
  const srv = await startServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    if (req.url === "/api/ws/user") {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ message: "Unauthorized" }));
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
    assert.equal(res.checks.portal.status, 200);
    assert.equal(res.checks.status.status, 200);
    assert.equal(res.checks.websocket.status, 401);
    assert.equal(res.checks.websocket.ok, true);
    assert.deepEqual(res.failures, []);
  } finally {
    await srv.close();
  }
});

test("probeWebSocketHandshake accepts real HTTP 101 Switching Protocols and HTTP 403 origin rejection", async () => {
  const srv101 = await startServer(
    (_req, res) => {
      res.writeHead(404);
      res.end();
    },
    (req, socket) => {
      const key = req.headers["sec-websocket-key"];
      const accept = createHash("sha1")
        .update(`${key}${WS_GUID}`)
        .digest("base64");
      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          "Upgrade: websocket\r\n" +
          "Connection: Upgrade\r\n" +
          `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
      socket.on("error", () => {});
      socket.on("close", () => socket.destroy());
      socket.end();
    },
  );
  const srv403 = await startServer((_req, res) => {
    res.writeHead(403, { "content-type": "application/json" });
    res.end(JSON.stringify({ message: "Forbidden origin" }));
  });
  try {
    const res101 = await probeWebSocketHandshake(srv101.url, {
      wsPath: "/api/ws/user",
    });
    assert.equal(res101.ok, true);
    assert.equal(res101.status, 101);

    const res403 = await probeWebSocketHandshake(srv403.url, {
      wsPath: "/api/ws/user",
    });
    assert.equal(res403.ok, true);
    assert.equal(res403.status, 403);
  } finally {
    await srv101.close();
    await srv403.close();
  }
});

test("runProductionCanary fails on 503 health, non-HTML portal/status/root, or 5xx/200 WS response", async () => {
  const srv = await startServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(503, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "degraded" }));
      return;
    }
    if (req.url === "/api/ws/user") {
      res.writeHead(502, { "content-type": "text/plain" });
      res.end("Bad Gateway");
      return;
    }
    if (req.url === "/portal") {
      res.writeHead(500, { "content-type": "text/plain" });
      res.end("Internal Error");
      return;
    }
    if (req.url === "/status") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("plain-text-not-html");
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("maintenance");
  });
  try {
    const res = await runProductionCanary(srv.url);
    assert.equal(res.ok, false);
    assert.equal(res.failures.length, 5);
    assert.ok(
      res.failures.some((f) => f.includes("Health") && f.includes("HTTP 503")),
    );
    assert.ok(
      res.failures.some((f) => f.includes("Web") && f.includes("HTML")),
    );
    assert.ok(
      res.failures.some((f) => f.includes("Portal") && f.includes("HTTP 500")),
    );
    assert.ok(
      res.failures.some((f) => f.includes("Status") && f.includes("HTML")),
    );
    assert.ok(
      res.failures.some((f) => f.includes("WebSocket") && f.includes("502")),
    );
  } finally {
    await srv.close();
  }
});

test("runProductionCanary supports healthOnly mode and optional WS skip", async () => {
  const srv = await startServer((req, res) => {
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    res.writeHead(500);
    res.end("boom");
  });
  try {
    const healthOnly = await runProductionCanary(srv.url, { healthOnly: true });
    assert.equal(healthOnly.ok, true);
    assert.equal(healthOnly.checks.health.status, 200);
    assert.equal(healthOnly.checks.web, undefined);

    const skippedWs = await probeWebSocketHandshake(srv.url, { wsPath: "" });
    assert.equal(skippedWs.ok, true);
    assert.equal(skippedWs.skipped, true);
  } finally {
    await srv.close();
  }
});
