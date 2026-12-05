import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import Quills from "../src/index.js";
import {
  QuillsSupportAgent,
  useQuillsState,
  useQuillsSupport,
} from "../src/react/index.js";
import { QuillsNextSupport } from "../src/next/index.js";
import { createQuillsProxyRewrite } from "../src/next/server.js";
import {
  createQuillsWebTokenHandler,
  signQuillsIdentityToken,
  verifyQuillsTokenDryRun,
} from "../src/server/index.js";
import { quillsDevProxy } from "../src/vite/index.js";
import {
  attachTauriBridge,
  buildTauriCsp,
  buildTauriSupportWindowUrl,
  isTauriRuntime,
} from "../src/tauri/index.js";
import { attachElectronBridge } from "../src/electron/index.js";
import { registerQuillsElements } from "../src/element/index.js";
import { QUILLS_INJECTION_KEY, QuillsVuePlugin } from "../src/vue/index.js";
import { quillsState, quillsSupport } from "../src/svelte/index.js";
import {
  mountQuillsSupport,
  subscribeQuillsState,
} from "../src/solid/index.js";

const BASE_OPTS = {
  instanceUrl: "https://support.acme.test",
  workspace: "acme",
};

afterEach(() => {
  Quills.destroy();
  vi.restoreAllMocks();
});

describe("@quills/widget/server", () => {
  it("signs valid HS256 JWTs verifiable with HMAC-SHA256 and enforces TTL bounds", async () => {
    const secret = "wgt_test_secret_1234567890";
    const token = await signQuillsIdentityToken(
      {
        sub: "user_42",
        email: "ada@acme.test",
        name: "Ada Lovelace",
        companies: [{ id: "org_1", name: "Acme" }],
        segments: ["enterprise"],
        traits: { plan: "pro", seats: 12, dropped: null },
      },
      secret,
      { ttlSeconds: 600, nowSeconds: 1_700_000_000 },
    );
    const [headerB64, payloadB64, sig] = token.split(".");
    expect(sig).toBe(
      createHmac("sha256", secret)
        .update(`${headerB64}.${payloadB64}`)
        .digest("base64url"),
    );
    const header = JSON.parse(
      Buffer.from(headerB64!, "base64url").toString("utf8"),
    );
    const payload = JSON.parse(
      Buffer.from(payloadB64!, "base64url").toString("utf8"),
    );
    expect(header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(payload).toMatchObject({
      sub: "user_42",
      email: "ada@acme.test",
      name: "Ada Lovelace",
      iat: 1_700_000_000,
      exp: 1_700_000_600,
      companies: [{ id: "org_1", name: "Acme" }],
      segments: ["enterprise"],
      traits: { plan: "pro", seats: 12 },
    });

    await expect(
      signQuillsIdentityToken({ sub: "u", email: "a@b.c" }, secret, {
        ttlSeconds: 3601,
      }),
    ).rejects.toThrow(/ttlSeconds/);
  });

  it("serves 204 when unauthenticated or unconfigured and 200 no-store when signed in", async () => {
    const unconfigured = createQuillsWebTokenHandler({
      secret: undefined,
      getUser: async () => ({ sub: "u1", email: "u@e.test" }),
    });
    const r0 = await unconfigured(
      new Request("https://app.test/api/support/token"),
    );
    expect(r0.status).toBe(204);

    const handler = createQuillsWebTokenHandler({
      secret: "wgt_secret",
      getUser: async (req) =>
        req.headers.get("x-user") ? { sub: "u1", email: "u1@acme.test" } : null,
    });
    const r1 = await handler(new Request("https://app.test/api/support/token"));
    expect(r1.status).toBe(204);
    expect(r1.headers.get("cache-control")).toBe("private, no-store");

    const r2 = await handler(
      new Request("https://app.test/api/support/token", {
        headers: { "x-user": "u1" },
      }),
    );
    expect(r2.status).toBe(200);
    expect(r2.headers.get("cache-control")).toBe("private, no-store");
    const json = (await r2.json()) as { token: string };
    expect(json.token.split(".")).toHaveLength(3);
  });

  it("dry-run verifies tokens via POST /widget/verify-token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ valid: true, warnings: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const res = await verifyQuillsTokenDryRun({
      instanceUrl: "https://support.acme.test/",
      workspace: "acme",
      ssoToken: "a.b.c",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(res).toEqual({ valid: true, warnings: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://support.acme.test/api/quills-public/acme/widget/verify-token",
      expect.objectContaining({ method: "POST" }),
    );
  });
});

describe("@quills/widget/next & @quills/widget/vite", () => {
  it("builds Next.js beforeFiles proxy rewrites cleanly", () => {
    expect(createQuillsProxyRewrite("https://support.acme.test")).toEqual({
      source: "/api/quills-public/:path*",
      destination: "https://support.acme.test/api/quills-public/:path*",
    });
    expect(
      createQuillsProxyRewrite(
        "https://support.acme.test/api/",
        "/support-proxy",
      ),
    ).toEqual({
      source: "/support-proxy/:path*",
      destination: "https://support.acme.test/api/quills-public/:path*",
    });
  });

  it("configures Vite dev & preview proxy and scrubs cookies", () => {
    const plugin = quillsDevProxy({ apiUrl: "https://support.acme.test/api" });
    const cfg = plugin.config();
    expect(cfg.server.proxy["/api/quills-public"]).toBeDefined();
    expect(cfg.preview.proxy["/api/quills-public"]).toBeDefined();
    const proxyEntry = cfg.server.proxy["/api/quills-public"] as {
      target: string;
      configure: (proxy: {
        on: (ev: string, fn: (...a: unknown[]) => void) => void;
      }) => void;
    };
    expect(proxyEntry.target).toBe("https://support.acme.test");
    const hooks: Record<string, (...a: unknown[]) => void> = {};
    proxyEntry.configure({
      on: (ev, fn) => {
        hooks[ev] = fn;
      },
    });
    const removeHeader = vi.fn();
    hooks.proxyReq!({ removeHeader });
    expect(removeHeader).toHaveBeenCalledWith("cookie");
    const resObj = {
      headers: { "set-cookie": ["a=1"] } as Record<string, unknown>,
    };
    hooks.proxyRes!(resObj);
    expect(resObj.headers["set-cookie"]).toBeUndefined();
  });

  it("mounts QuillsNextSupport, syncs pathname, hides on excludePaths, and fetches token", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ token: "hdr.pay.sig" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const { rerender } = render(
      <QuillsNextSupport
        {...BASE_OPTS}
        pathname="/dashboard"
        excludePaths={["/embed/*"]}
        userKey="u1"
      />,
    );
    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/support/token",
        expect.objectContaining({ credentials: "same-origin" }),
      ),
    );
    expect(Quills.getState().initialized).toBe(true);
    rerender(
      <QuillsNextSupport
        {...BASE_OPTS}
        pathname="/embed/card"
        excludePaths={["/embed/*"]}
        userKey="u1"
      />,
    );
    expect(Quills.isOpen()).toBe(false);
  });
});

describe("@quills/widget/react declarative & state hooks", () => {
  it("mounts QuillsSupportAgent inline in StrictMode and updates useQuillsState & useQuillsSupport", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ enabled: true, config: {} }), {
        status: 200,
      }),
    );
    function StatusProbe() {
      const state = useQuillsState();
      const support = useQuillsSupport();
      return (
        <div data-testid="probe">
          {String(state.initialized)}:{String(support.isOpen)}:
          {support.unreadCount}
        </div>
      );
    }
    const { getByTestId, container } = render(
      <StrictMode>
        <StatusProbe />
        <QuillsSupportAgent {...BASE_OPTS} inline />
      </StrictMode>,
    );
    await waitFor(() => {
      expect(getByTestId("probe").textContent).toBe("true:true:0");
    });
    const iframe = container.querySelector("iframe");
    expect(iframe?.src).toContain("mode=support");
    expect(iframe?.src).toContain("view=chat");
    expect(iframe?.src).toContain("inline=1");
  });
});

describe("@quills/widget/tauri & @quills/widget/electron", () => {
  it("wires Tauri navigation, badge, CSP, and secondary window URL helpers", () => {
    expect(isTauriRuntime()).toBe(false);
    const openExternalUrl = vi.fn();
    const detach = attachTauriBridge({
      openExternalUrl,
      appInfo: { appName: "AcmeDesktop", appVersion: "2.1.0", os: "macos" },
    });
    const url = buildTauriSupportWindowUrl({
      ...BASE_OPTS,
      initialView: "chat",
      locale: "en",
    });
    expect(url).toBe(
      "https://support.acme.test/api/quills-public/acme/widget/?inline=1&mode=support&view=chat&locale=en",
    );
    const csp = buildTauriCsp("https://support.acme.test/api");
    expect(csp).toContain("frame-src 'self' https://support.acme.test");
    expect(csp).toContain(
      "connect-src ipc: http://ipc.localhost https://support.acme.test",
    );
    detach();

    const detachElectron = attachElectronBridge({
      openExternal: vi.fn(),
      setBadgeCount: vi.fn(),
      appInfo: { appVersion: "1.0.0" },
    });
    detachElectron();
  });
});

describe("Universal adapters: Web Component, Vue, Svelte, Solid", () => {
  it("registers and mounts <quills-support> custom element with live attribute updates", () => {
    registerQuillsElements();
    const el = document.createElement("quills-support");
    el.setAttribute("instance-url", BASE_OPTS.instanceUrl);
    el.setAttribute("workspace", BASE_OPTS.workspace);
    el.setAttribute("theme", "dark");
    document.body.appendChild(el);
    expect(Quills.getState().initialized).toBe(true);
    expect(Quills.getState().theme).toBe("dark");
    el.setAttribute("theme", "light");
    expect(Quills.getState().theme).toBe("light");
    el.remove();
    expect(Quills.getState().initialized).toBe(false);
  });

  it("supports Vue plugin, Svelte action/store, and Solid mount/subscriber", () => {
    const provided = new Map<unknown, unknown>();
    const globals: Record<string, unknown> = {};
    QuillsVuePlugin.install(
      {
        config: { globalProperties: globals },
        provide: (k, v) => provided.set(k, v),
      },
      BASE_OPTS,
    );
    expect(globals.$quills).toBe(Quills);
    expect(provided.get(QUILLS_INJECTION_KEY)).toBe(Quills);
    expect(Quills.getState().initialized).toBe(true);
    Quills.destroy();

    const host = document.createElement("div");
    document.body.appendChild(host);
    let latestUnread = -1;
    const unsubStore = quillsState.subscribe((s) => {
      latestUnread = s.unreadCount;
    });
    const action = quillsSupport(host, { ...BASE_OPTS, theme: "dark" });
    expect(Quills.getState().theme).toBe("dark");
    expect(latestUnread).toBe(0);
    action.update?.({ ...BASE_OPTS, theme: "light" });
    expect(Quills.getState().theme).toBe("light");
    action.destroy?.();
    unsubStore();

    const states: boolean[] = [];
    const unsubSolid = subscribeQuillsState((s) => states.push(s.open));
    const cleanupSolid = mountQuillsSupport({ ...BASE_OPTS });
    Quills.open({ view: "chat" });
    expect(states).toContain(true);
    cleanupSolid();
    unsubSolid();
    host.remove();
  });
});
