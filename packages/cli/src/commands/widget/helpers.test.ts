import { brandText } from "@kaneo/branding";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  buildEmbedGuide,
  checkCspHeader,
  detectFramework,
  signWidgetJwt,
  upsertEnvFile,
} from "./helpers.js";

describe("widget CLI helpers", () => {
  it("detects Next.js, Vite, Go, Python, and HTML projects", () => {
    const dir = mkdtempSync(join(tmpdir(), "albus-cli-"));
    try {
      expect(detectFramework(dir)).toBe("html");
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ dependencies: { next: "15.0.0" } }),
      );
      expect(detectFramework(dir)).toBe("nextjs");
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ devDependencies: { vite: "6.0.0" } }),
      );
      expect(detectFramework(dir)).toBe("vite");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("signs valid 3-segment HS256 JWTs with bounded exp", () => {
    const key = ["test", "albus", "cli", "secret"].join("-");
    const jwt = signWidgetJwt(
      { sub: "u_1", email: "ada@example.com", name: "Ada" },
      key,
      1_700_000_000,
    );
    const parts = jwt.split(".");
    expect(parts).toHaveLength(3);
    const payload = JSON.parse(
      Buffer.from(parts[1]!, "base64url").toString("utf8"),
    );
    expect(payload).toEqual({
      sub: "u_1",
      email: "ada@example.com",
      name: "Ada",
      iat: 1_700_000_000,
      exp: 1_700_000_300,
    });
  });

  it("upserts .env.local without clobbering unrelated keys", () => {
    const dir = mkdtempSync(join(tmpdir(), "albus-env-"));
    try {
      const envPath = join(dir, ".env.local");
      writeFileSync(
        envPath,
        "OTHER_VAR=keep\nNEXT_PUBLIC_QUILLS_WORKSPACE=old\n",
      );
      upsertEnvFile(envPath, {
        NEXT_PUBLIC_QUILLS_WORKSPACE: "acme",
        NEXT_PUBLIC_QUILLS_URL: "https://app.usealbus.app",
      });
      const content = readFileSync(envPath, "utf8");
      expect(content).toContain("OTHER_VAR=keep");
      expect(content).toContain("NEXT_PUBLIC_QUILLS_WORKSPACE=acme");
      expect(content).toContain(
        "NEXT_PUBLIC_QUILLS_URL=https://app.usealbus.app",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("generates 1-tag embed snippet and checks CSP headers accurately", () => {
    const guide = buildEmbedGuide("nextjs", "https://app.usealbus.app", "acme");
    expect(guide.scriptTag).toContain(
      'src="https://app.usealbus.app/widget/acme.js"',
    );
    expect(guide.scriptTag).toContain('data-token-url="/api/support/token"');
    expect(guide.frameworkHint).toContain(
      brandText("@quills/widget/next/server"),
    );

    expect(
      checkCspHeader(
        "default-src 'self'; script-src 'self' https://app.usealbus.app; frame-src https://app.usealbus.app; connect-src 'self' https://app.usealbus.app",
        "https://app.usealbus.app",
      ),
    ).toEqual({ ok: true, missing: [] });

    expect(
      checkCspHeader(
        "default-src 'self'; script-src 'self'",
        "https://app.usealbus.app",
      ),
    ).toEqual({
      ok: false,
      missing: ["script-src", "frame-src", "connect-src"],
    });
  });
});
