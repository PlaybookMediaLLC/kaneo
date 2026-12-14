import assert from "node:assert/strict";
import { test } from "node:test";
import {
  VALID_BROWSER_TARGETS,
  buildBrowserDestinations,
  openUrlInBrowser,
  promptOpenInBrowser,
  runOpenCommand,
} from "./browser.mjs";
import { buildDeepLinks } from "./format.mjs";
import {
  copyToClipboard,
  extractAuthLinkFromText,
  extractOtpFromText,
  fetchLatestMailpitAuth,
  listRecentMailpitMessages,
  promptMailpitOtp,
  runOtpCommand,
} from "./mailpit.mjs";

function makeJsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: async () => body };
}

test("extractOtpFromText extracts 6-digit OTPs from plain text and HTML while ignoring noise", () => {
  assert.equal(
    extractOtpFromText("Your verification code is 482910. Expires in 10 min."),
    "482910",
  );
  assert.equal(
    extractOtpFromText(
      `<style>.btn{color:#123456;background:#654321}</style>
       <p>Sent at 2026-12-14T14:26:47.123456Z (12:34:56) &#123456;</p>
       <a href="http://127.0.0.1:5190/posts/999888">Open</a>
       <div>Your sign-in OTP: <strong>739204</strong></div>`,
    ),
    "739204",
  );
  assert.equal(
    extractOtpFromText("123456 is your Albus sign-in code"),
    "123456",
  );
  assert.equal(
    extractOtpFromText(
      "Colors #123456 #654321 at 2026-12-14T10:20:30.987654Z http://127.0.0.1:5190/item/555666",
    ),
    null,
  );
  assert.equal(extractOtpFromText("Order #12345678 confirmed"), null);
  assert.equal(extractOtpFromText(""), null);
  assert.equal(extractOtpFromText(null), null);
});

test("extractAuthLinkFromText matches local auth links and ignores non-auth or remote URLs", () => {
  assert.equal(
    extractAuthLinkFromText(
      "Click to sign in: http://127.0.0.1:1390/api/auth/magic-link/verify?token=abc123.",
    ),
    "http://127.0.0.1:1390/api/auth/magic-link/verify?token=abc123",
  );
  assert.equal(
    extractAuthLinkFromText(
      `<a href="http://localhost:5190/auth/callback?token=xyz&amp;next=/portal">Sign in</a>`,
    ),
    "http://localhost:5190/auth/callback?token=xyz&next=/portal",
  );
  assert.equal(
    extractAuthLinkFromText(
      "Visit http://127.0.0.1:5190/portal/quills_portal_demo for updates",
    ),
    null,
  );
  assert.equal(
    extractAuthLinkFromText(
      "External https://example.com/auth/verify?token=secret",
    ),
    null,
  );
  assert.equal(extractAuthLinkFromText(undefined), null);
});

test("fetchLatestMailpitAuth and listRecentMailpitMessages query Mailpit v1 API cleanly", async () => {
  const seenUrls = [];
  const fakeFetch = async (url) => {
    seenUrls.push(url);
    if (url.includes("/api/v1/messages")) {
      return makeJsonResponse({
        messages: [
          {
            ID: "msg-2",
            To: [{ Address: "portal-demo@example.test" }],
            Subject: "482910 is your Albus sign-in code",
            Created: "2026-12-14T14:20:00Z",
            Snippet: "Your sign-in code is 482910",
          },
          {
            ID: "msg-1",
            To: [{ Address: "portal-customer@example.test" }],
            Subject: "Welcome",
            Created: "2026-12-14T14:10:00Z",
          },
        ],
      });
    }
    if (url.endsWith("/api/v1/message/msg-2")) {
      return makeJsonResponse({
        ID: "msg-2",
        To: [{ Address: "portal-demo@example.test" }],
        Subject: "482910 is your Albus sign-in code",
        Created: "2026-12-14T14:20:00Z",
        Text: "Use 482910 or http://127.0.0.1:1390/api/auth/magic-link/verify?token=tok42",
        HTML: "<p>Use <strong>482910</strong></p>",
      });
    }
    return makeJsonResponse({}, { ok: false, status: 404 });
  };

  const latest = await fetchLatestMailpitAuth({
    inboxPort: 51391,
    fetchFn: fakeFetch,
  });
  assert.deepEqual(seenUrls, [
    "http://127.0.0.1:51391/api/v1/messages?limit=10",
    "http://127.0.0.1:51391/api/v1/message/msg-2",
  ]);
  assert.equal(latest.found, true);
  assert.equal(latest.id, "msg-2");
  assert.equal(latest.to, "portal-demo@example.test");
  assert.equal(latest.otp, "482910");
  assert.equal(
    latest.link,
    "http://127.0.0.1:1390/api/auth/magic-link/verify?token=tok42",
  );
  assert.equal(latest.inboxUrl, "http://127.0.0.1:51391");

  const recent = await listRecentMailpitMessages({
    inboxPort: 51391,
    limit: 2,
    fetchFn: fakeFetch,
  });
  assert.equal(recent.length, 2);
  assert.equal(recent[0].id, "msg-2");
  assert.equal(recent[1].to, "portal-customer@example.test");

  const empty = await fetchLatestMailpitAuth({
    inboxPort: 51391,
    fetchFn: async () => makeJsonResponse({ messages: [] }),
  });
  assert.deepEqual(empty, {
    found: false,
    inboxUrl: "http://127.0.0.1:51391",
  });

  await assert.rejects(
    () =>
      fetchLatestMailpitAuth({
        inboxPort: 51391,
        fetchFn: async () => {
          throw new Error("ECONNREFUSED");
        },
      }),
    /Mailpit is unreachable at http:\/\/127\.0\.0\.1:51391/,
  );
});

test("copyToClipboard uses platform tools and degrades cleanly on headless environments", () => {
  const calls = [];
  const darwinRes = copyToClipboard("482910", {
    platform: "darwin",
    spawnSyncFn: (cmd, args, opts) => {
      calls.push({ cmd, args, input: opts.input });
      return { status: 0 };
    },
  });
  assert.deepEqual(darwinRes, { ok: true, tool: "pbcopy" });
  assert.deepEqual(calls[0], { cmd: "pbcopy", args: [], input: "482910" });

  const winRes = copyToClipboard("482910", {
    platform: "win32",
    spawnSyncFn: (cmd) => ({ status: cmd === "clip" ? 0 : 1 }),
  });
  assert.deepEqual(winRes, { ok: true, tool: "clip" });

  const linuxFallback = copyToClipboard("482910", {
    platform: "linux",
    spawnSyncFn: (cmd) =>
      cmd === "wl-copy"
        ? { error: new Error("ENOENT"), status: null }
        : { status: 0 },
  });
  assert.deepEqual(linuxFallback, { ok: true, tool: "xclip" });

  const headless = copyToClipboard("482910", {
    platform: "linux",
    spawnSyncFn: () => {
      throw new Error("no display");
    },
  });
  assert.deepEqual(headless, { ok: false, tool: null });
  assert.deepEqual(copyToClipboard(""), { ok: false, tool: null });
});

test("runOtpCommand handles single-shot, JSON, and watch polling cleanly", async () => {
  let pollCount = 0;
  const fakeFetch = async (url) => {
    if (url.includes("/api/v1/messages")) {
      pollCount += 1;
      if (pollCount === 1) return makeJsonResponse({ messages: [] });
      return makeJsonResponse({
        messages: [
          {
            ID: "msg-new",
            To: [{ Address: "portal-demo@example.test" }],
            Subject: "Sign-in code",
            Created: "2026-12-14T14:25:00Z",
          },
        ],
      });
    }
    return makeJsonResponse({
      ID: "msg-new",
      To: [{ Address: "portal-demo@example.test" }],
      Subject: "Sign-in code",
      Text: "Your code is 654321",
    });
  };

  const logs = [];
  const copied = [];
  const emptySingle = await runOtpCommand({
    copy: true,
    json: true,
    fetchFn: fakeFetch,
    copyFn: (val) => {
      copied.push(val);
      return { ok: true, tool: "pbcopy" };
    },
    logFn: (line) => logs.push(line),
  });
  assert.equal(emptySingle.found, false);
  assert.equal(JSON.parse(logs[0]).found, false);
  assert.equal(copied.length, 0);

  pollCount = 0;
  const watchLogs = [];
  const controller = new AbortController();
  const watchResult = await runOtpCommand({
    copy: true,
    watch: true,
    json: false,
    pollIntervalMs: 15,
    timeoutMs: 500,
    signal: controller.signal,
    fetchFn: async (url) => {
      const res = await fakeFetch(url);
      if (url.endsWith("/api/v1/message/msg-new")) {
        setTimeout(() => controller.abort(), 10);
      }
      return res;
    },
    copyFn: (val) => {
      copied.push(val);
      return { ok: true, tool: "pbcopy" };
    },
    logFn: (line) => watchLogs.push(line),
  });
  assert.equal(watchResult.found, true);
  assert.equal(watchResult.otp, "654321");
  assert.deepEqual(copied, ["654321"]);
  assert.ok(watchLogs.some((line) => line.includes("654321")));
});

test("promptMailpitOtp copies OTP and opens Mailpit when requested", async () => {
  const opened = [];
  const copied = [];
  const fakeFetch = async (url) => {
    if (url.includes("/api/v1/messages")) {
      return makeJsonResponse({
        messages: [{ ID: "m1", Subject: "Code 112233" }],
      });
    }
    return makeJsonResponse({
      ID: "m1",
      To: "portal-demo@example.test",
      Subject: "Code 112233",
      Text: "OTP: 112233",
    });
  };
  const result = await promptMailpitOtp({
    inboxPort: 51391,
    fetchFn: fakeFetch,
    copyFn: (val) => {
      copied.push(val);
      return { ok: true, tool: "pbcopy" };
    },
    openFn: (url) => opened.push(url),
    selectFn: async () => "open",
  });
  assert.equal(result.otp, "112233");
  assert.deepEqual(copied, ["112233"]);
  assert.deepEqual(opened, ["http://127.0.0.1:51391"]);
});

test("buildBrowserDestinations returns all 13 ordered destinations matching deep links", () => {
  const urls = buildDeepLinks({
    webBase: "http://127.0.0.1:5190",
    apiBase: "http://127.0.0.1:1390",
  });
  const destinations = buildBrowserDestinations(urls);
  assert.equal(destinations.length, 13);
  assert.deepEqual(
    destinations.map((d) => d.value),
    [
      "portal",
      "inbox",
      "ai-studio",
      "operator",
      "qa-monitors",
      "channels",
      "help-center",
      "status-page",
      "billing",
      "kaneo",
      "www",
      "mailpit",
      "api-health",
    ],
  );
  assert.deepEqual(
    VALID_BROWSER_TARGETS,
    destinations.map((d) => d.value),
  );
  assert.equal(
    destinations.find((d) => d.value === "ai-studio").url,
    "http://127.0.0.1:5190/feedback/quills_portal_demo/autopilot",
  );
  assert.equal(
    destinations.find((d) => d.value === "www").url,
    "http://localhost:3002",
  );
  assert.equal(
    destinations.find((d) => d.value === "mailpit").url,
    "http://127.0.0.1:51391",
  );
  assert.equal(buildBrowserDestinations().length, 13);
});

test("openUrlInBrowser validates http/https only and uses detached platform commands", () => {
  const calls = [];
  const makeSpawn = () => (cmd, args, opts) => {
    let unrefCalled = false;
    calls.push({
      cmd,
      args,
      opts,
      markUnref: () => {
        unrefCalled = true;
      },
      wasUnrefCalled: () => unrefCalled,
    });
    const entry = calls[calls.length - 1];
    return {
      on: () => {},
      unref: () => entry.markUnref(),
    };
  };

  openUrlInBrowser("http://127.0.0.1:5190/portal/quills_portal_demo", {
    platform: "darwin",
    spawnFn: makeSpawn(),
  });
  assert.equal(calls[0].cmd, "open");
  assert.deepEqual(calls[0].args, [
    "http://127.0.0.1:5190/portal/quills_portal_demo",
  ]);
  assert.equal(calls[0].opts.detached, true);
  assert.equal(calls[0].wasUnrefCalled(), true);

  openUrlInBrowser("https://example.test/docs", {
    platform: "linux",
    spawnFn: makeSpawn(),
  });
  assert.equal(calls[1].cmd, "xdg-open");

  openUrlInBrowser("http://127.0.0.1:51391", {
    platform: "win32",
    spawnFn: makeSpawn(),
  });
  assert.equal(calls[2].cmd, "cmd");
  assert.deepEqual(calls[2].args, [
    "/c",
    "start",
    "",
    "http://127.0.0.1:51391/",
  ]);

  assert.throws(
    () => openUrlInBrowser("javascript:alert(1)", { spawnFn: makeSpawn() }),
    /unsupported URL protocol/,
  );
  assert.throws(
    () => openUrlInBrowser("file:///etc/passwd", { spawnFn: makeSpawn() }),
    /unsupported URL protocol/,
  );
  assert.throws(
    () => openUrlInBrowser("not a url", { spawnFn: makeSpawn() }),
    /Invalid URL/,
  );
});

test("runOpenCommand and promptOpenInBrowser open targets or report valid slugs", async () => {
  const urls = buildDeepLinks({
    webBase: "http://127.0.0.1:5190",
    apiBase: "http://127.0.0.1:1390",
  });
  const opened = [];
  const logs = [];

  const defaultResult = runOpenCommand({
    urls,
    openFn: (u) => opened.push(u),
    logFn: (m) => logs.push(m),
  });
  assert.equal(defaultResult.target, "inbox");
  assert.equal(
    opened[0],
    "http://127.0.0.1:5190/feedback/quills_portal_demo/conversations/all",
  );

  const portalResult = runOpenCommand({
    target: "PORTAL",
    urls,
    openFn: (u) => opened.push(u),
    logFn: (m) => logs.push(m),
  });
  assert.equal(portalResult.target, "portal");
  assert.equal(opened[1], "http://127.0.0.1:5190/portal/quills_portal_demo");

  assert.throws(
    () => runOpenCommand({ target: "bogus", urls, openFn: () => {} }),
    /Unknown target "bogus".*portal.*inbox.*api-health/,
  );

  const picked = await promptOpenInBrowser({
    urls,
    openFn: (u) => opened.push(u),
    selectFn: async () => "mailpit",
  });
  assert.equal(picked.value, "mailpit");
  assert.equal(opened[2], "http://127.0.0.1:51391");
});
