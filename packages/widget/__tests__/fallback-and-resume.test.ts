import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { createSDK } from "../src/core/sdk.js";

describe("Widget resilient fallback (#316/#318) and email resume forwarding (#319)", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    window.location.hash = "";
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    window.location.hash = "";
  });

  it("invokes onLoadError and renders data-quills-fallback mailto link on LOAD_TIMEOUT", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ enabled: true, config: {} }), {
        status: 200,
      }),
    );
    const errors: Array<{ code: string; message: string }> = [];
    const sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: "https://support.example.test",
      workspace: "acme",
      fallbackEmail: "help@acme.test",
      loadTimeoutMs: 500,
      onLoadError: (err: { code: string; message: string }) => errors.push(err),
    });

    sdk.dispatch("open");
    vi.advanceTimersByTime(550);

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "LOAD_TIMEOUT" }),
      ]),
    );
    const link = document.querySelector<HTMLAnchorElement>(
      'a[data-quills-fallback="true"]',
    );
    expect(link).not.toBeNull();
    expect(link?.getAttribute("href")).toBe("mailto:help@acme.test");
    sdk.dispatch("destroy");
  });

  it("triggers CONFIG_LOAD_ERROR and renders fallback link when config fetch is blocked", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Blocked by client"),
    );
    const errors: Array<{ code: string; message: string }> = [];
    const sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: "https://support.example.test",
      workspace: "acme",
      preload: "idle",
      fallbackEmail: "support@acme.test",
      onLoadError: (err: { code: string; message: string }) => errors.push(err),
    });

    await vi.advanceTimersByTimeAsync(10);

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "CONFIG_LOAD_ERROR" }),
      ]),
    );
    const link = document.querySelector<HTMLAnchorElement>(
      'a[data-quills-fallback="true"]',
    );
    expect(link?.getAttribute("href")).toBe("mailto:support@acme.test");
    sdk.dispatch("destroy");
  });

  it("forwards #quills_resume token to widget iframe, places query params before hash, and scrubs parent hash (#319)", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ enabled: true, config: {} }), {
        status: 200,
      }),
    );
    window.location.hash = "#quills_resume=tok_abc_123";
    const sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: "https://support.example.test",
      workspace: "acme",
      locale: "en",
      mode: "support",
    });

    expect(sdk.isOpen()).toBe(true);
    const iframe = document.querySelector<HTMLIFrameElement>("iframe");
    expect(iframe).not.toBeNull();
    const parsed = new URL(iframe!.src);
    expect(parsed.searchParams.get("locale")).toBe("en");
    expect(parsed.searchParams.get("mode")).toBe("support");
    expect(parsed.hash).toBe("#quills_resume=tok_abc_123");
    expect(window.location.hash).not.toContain("quills_resume");
    sdk.dispatch("destroy");
  });
});
