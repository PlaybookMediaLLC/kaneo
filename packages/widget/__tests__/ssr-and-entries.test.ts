// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import Quills from "../src/index.js";
import { signQuillsIdentityToken } from "../src/server/index.js";
import { createQuillsProxyRewrite } from "../src/next/server.js";
import { quillsDevProxy } from "../src/vite/index.js";

describe("SSR safety and client directives", () => {
  it("keeps core Quills SDK methods no-op and crash-free when window is undefined", async () => {
    expect(typeof window).toBe("undefined");
    expect(() =>
      Quills.init({
        instanceUrl: "https://support.acme.test",
        workspace: "acme",
        mode: "support",
      }),
    ).not.toThrow();
    expect(() => Quills.open({ view: "chat" })).not.toThrow();
    expect(() => Quills.setTheme("dark")).not.toThrow();
    expect(() => Quills.setLocale("en")).not.toThrow();
    expect(() => Quills.setPageContext({ pathname: "/pricing" })).not.toThrow();
    expect(() => Quills.close()).not.toThrow();
    expect(Quills.getState().initialized).toBe(false);
    await expect(Quills.logout()).resolves.toBeUndefined();
    expect(() => Quills.destroy()).not.toThrow();
  });

  it("keeps server, next/server, and vite entries pure and usable in Node", async () => {
    const jwt = await signQuillsIdentityToken(
      { sub: "usr_1", email: "dev@acme.test" },
      "wgt_secret_key",
    );
    expect(jwt.split(".")).toHaveLength(3);
    expect(createQuillsProxyRewrite("https://support.acme.test").source).toBe(
      "/api/quills-public/:path*",
    );
    expect(quillsDevProxy({ apiUrl: "https://support.acme.test" }).name).toBe(
      "quills-dev-proxy",
    );
  });

  it('emits "use client" on React, Next client, and UI built entries and omits it on server entries', () => {
    for (const rel of [
      "../dist/react/index.js",
      "../dist/react/index.cjs",
      "../dist/next/index.js",
      "../dist/next/index.cjs",
      "../dist/ui/index.js",
      "../dist/ui/index.cjs",
    ]) {
      const code = readFileSync(new URL(rel, import.meta.url), "utf8");
      expect(code.startsWith('"use client";'), rel).toBe(true);
    }
    for (const rel of [
      "../dist/server/index.js",
      "../dist/next/server.js",
      "../dist/vite/index.js",
    ]) {
      const code = readFileSync(new URL(rel, import.meta.url), "utf8");
      expect(code.startsWith('"use client";'), rel).toBe(false);
    }
  });
});
