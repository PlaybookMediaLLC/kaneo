import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { createDestinationLookup } from "../../apps/api/src/import/destination-lookup";
import { createGuardedFetch } from "../../apps/api/src/import/guarded-fetch";
import { verifyGiteaSignature } from "../../apps/api/src/plugins/gitea/utils/verify-signature";
import { escapeLikePattern } from "../../apps/api/src/search/like-pattern";
import {
  localStorageRoutes,
  resolveLocalStoragePath,
  signLocalStorageToken,
  verifyLocalStorageToken,
} from "../../apps/api/src/storage/local-driver";
import { listTasksQuery } from "../../apps/api/src/task/schema";
import { validateCustomFieldValue } from "../../apps/api/src/task/validate-task-fields";
import {
  assertPublicDestination,
  isDisallowedAddress,
} from "../../apps/api/src/utils/assert-public-destination";
import { resolveRuntimeSecret } from "../../apps/api/src/utils/auth-secret";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env.NODE_ENV = ORIGINAL_ENV.NODE_ENV;
  process.env.AUTH_SECRET = ORIGINAL_ENV.AUTH_SECRET;
  process.env.AUTH_SECRET_FILE = ORIGINAL_ENV.AUTH_SECRET_FILE;
  process.env.BETTER_AUTH_SECRET = ORIGINAL_ENV.BETTER_AUTH_SECRET;
  process.env.BETTER_AUTH_SECRET_FILE = ORIGINAL_ENV.BETTER_AUTH_SECRET_FILE;
  process.env.LOCAL_STORAGE_DIR = ORIGINAL_ENV.LOCAL_STORAGE_DIR;
  process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS =
    ORIGINAL_ENV.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS;
});

describe("Adversarial & Security Verification (INV-01, INV-12, INV-13, INV-16, INV-17)", () => {
  it("blocks path traversal, null bytes, absolute paths, and symlink-like escapes in local storage", () => {
    const jail = mkdtempSync(join(tmpdir(), "kaneo-jail-"));
    try {
      const maliciousKeys = [
        "../etc/passwd",
        "workspace/../../etc/shadow",
        "..\\..\\windows\\system32\\config",
        "/etc/passwd",
        "\\absolute\\path",
        "safe/file\0.png",
        ".",
        "..",
        "",
        "a/./b",
      ];
      for (const key of maliciousKeys) {
        expect(() => resolveLocalStoragePath(key, jail)).toThrow();
      }
      const valid = resolveLocalStoragePath("workspace/ws1/file.png", jail);
      expect(valid.startsWith(jail)).toBe(true);
    } finally {
      rmSync(jail, { recursive: true, force: true });
    }
  });

  it("rejects forged, expired, wrong-op, and oversized Content-Length local storage tokens", async () => {
    const jail = mkdtempSync(join(tmpdir(), "kaneo-upload-"));
    process.env.LOCAL_STORAGE_DIR = jail;
    try {
      const token = signLocalStorageToken({
        op: "upload",
        key: "workspace/ws1/test.txt",
        maxBytes: 16,
      });
      // Tampered signature
      const [encoded] = token.split(".");
      expect(() => verifyLocalStorageToken(`${encoded}.forgedsig`)).toThrow();
      // Expired token
      const expired = signLocalStorageToken(
        { op: "download", key: "workspace/ws1/test.txt" },
        -5,
      );
      expect(() => verifyLocalStorageToken(expired)).toThrow();
      // Oversized Content-Length rejected with 413 before writing
      const res = await localStorageRoutes.request(`/upload/${token}`, {
        method: "PUT",
        headers: { "content-length": "999999999" },
        body: "tiny",
      });
      expect(res.status).toBe(413);
      // Wrong operation token rejected with 403
      const dlToken = signLocalStorageToken({
        op: "download",
        key: "workspace/ws1/test.txt",
      });
      const wrongOp = await localStorageRoutes.request(`/upload/${dlToken}`, {
        method: "PUT",
        body: "hello",
      });
      expect(wrongOp.status).toBe(403);
    } finally {
      rmSync(jail, { recursive: true, force: true });
    }
  });

  it("fails closed when runtime secret is missing or short outside test mode (zero hardcoded fallback)", () => {
    process.env.NODE_ENV = "production";
    delete process.env.AUTH_SECRET;
    delete process.env.AUTH_SECRET_FILE;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.BETTER_AUTH_SECRET_FILE;
    expect(() => resolveRuntimeSecret()).toThrow(/AUTH_SECRET is not set/);
    process.env.AUTH_SECRET = "too-short";
    expect(() => resolveRuntimeSecret()).toThrow(/less than 32 characters/);
  });

  it("blocks adversarial SSRF destinations including multicast, reserved, IPv6 transition, and dual-stack private AAAA", async () => {
    delete process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS;
    const hostileAddresses = [
      "127.0.0.1",
      "10.0.0.1",
      "169.254.169.254",
      "100.64.0.1",
      "192.0.0.1",
      "198.18.0.1",
      "224.0.0.1",
      "240.0.0.1",
      "255.255.255.255",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "::ffff:0:127.0.0.1",
      "::ffff:224.0.0.1",
      "2002:7f00:0001::1",
      "64:ff9b::169.254.169.254",
      "64:ff9b:1::1",
      "ff02::1",
      "localhost",
    ];
    for (const addr of hostileAddresses) {
      expect(isDisallowedAddress(addr)).toBe(true);
    }
    expect(isDisallowedAddress("64:ff9b:2::1")).toBe(false);
    expect(isDisallowedAddress("2606:4700:4700::1111")).toBe(false);
    await expect(
      assertPublicDestination("http://224.0.0.1/hook", "Webhook"),
    ).rejects.toThrow(/non-routable/);
    await expect(
      assertPublicDestination("file:///etc/passwd", "Webhook"),
    ).rejects.toThrow(/http or https/);

    // Dual-stack host returning public IPv4 + private IPv6 MUST be blocked even when caller asks for family: 4
    const lookup = createDestinationLookup((_host, opts, cb) => {
      expect(opts.family).toBe(0);
      cb(null, [
        { address: "93.184.216.34", family: 4 },
        { address: "fd00::1", family: 6 },
      ]);
    });
    const lookupError = await new Promise<Error | null>((resolve) => {
      lookup("dualstack.example", { family: 4, all: false }, (err) =>
        resolve(err),
      );
    });
    expect(lookupError).toBeTruthy();
  });

  it("strips Authorization headers when HTTP redirects to HTTPS on a different port", async () => {
    const seenHeaders: Headers[] = [];
    let call = 0;
    const guarded = createGuardedFetch("Import", {
      baseFetch: async (_url, init) => {
        seenHeaders.push(new Headers(init?.headers));
        call += 1;
        if (call === 1) {
          return new Response(null, {
            status: 302,
            headers: { location: "https://93.184.216.34:8443/api/secret" },
          });
        }
        return new Response("ok", { status: 200 });
      },
    });

    await guarded.fetch("http://93.184.216.34:8080/api/start", {
      headers: { authorization: "Bearer super-secret-token" },
    });
    expect(seenHeaders[0]?.get("authorization")).toBe(
      "Bearer super-secret-token",
    );
    expect(seenHeaders[1]?.get("authorization")).toBeNull();
  });

  it("rejects forged Gitea signatures with trailing non-hex garbage, empty secrets, or wrong secrets", () => {
    const body = JSON.stringify({ action: "opened" });
    const valid = createHmac("sha256", "top-secret").update(body).digest("hex");
    const emptySecretSig = createHmac("sha256", "").update(body).digest("hex");
    expect(verifyGiteaSignature(body, "top-secret", valid)).toBe(true);
    expect(verifyGiteaSignature(body, "top-secret", `${valid}zzzz`)).toBe(
      false,
    );
    expect(verifyGiteaSignature(body, "wrong-secret", valid)).toBe(false);
    expect(verifyGiteaSignature(body, "", emptySecretSig)).toBe(false);
    expect(verifyGiteaSignature(body, "top-secret", "")).toBe(false);
    expect(verifyGiteaSignature(body, "top-secret", undefined)).toBe(false);
  });

  it("rejects malformed dueBefore/dueAfter query strings and hostile custom field payloads", () => {
    for (const badDate of [
      "not-a-date",
      "2025-02-31",
      "2025-13-01",
      "'; DROP TABLE task; --",
      "",
    ]) {
      expect(listTasksQuery.safeParse({ dueBefore: badDate }).success).toBe(
        false,
      );
      expect(listTasksQuery.safeParse({ dueAfter: badDate }).success).toBe(
        false,
      );
    }
    expect(
      listTasksQuery.safeParse({ dueBefore: "2026-12-31T23:59:59Z" }).success,
    ).toBe(true);

    expect(
      validateCustomFieldValue("<script>alert(1)</script>", "date", "Due"),
    ).not.toBeNull();
    expect(
      validateCustomFieldValue("Infinity", "number", "Estimate"),
    ).not.toBeNull();
    expect(
      validateCustomFieldValue('["__proto__"]', "multiselect", "Tags", ["a"]),
    ).not.toBeNull();
  });

  it("escapes SQL LIKE wildcard injection payloads cleanly", () => {
    expect(escapeLikePattern("%_\\admin%")).toBe("\\%\\_\\\\admin\\%");
    expect(escapeLikePattern("100%_off")).toBe("100\\%\\_off");
  });
});
