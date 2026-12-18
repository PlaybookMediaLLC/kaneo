// @vitest-environment happy-dom
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vite-plus/test";
import { createSDK } from "../src/core/sdk";
import { capturePage } from "../src/core/capture";

vi.mock("../src/core/capture", () => ({ capturePage: vi.fn() }));

let sdk: ReturnType<typeof createSDK> | undefined;

const ORIGIN = "https://feedback.acme.com";
const WORKSPACE = "acme";

function stubIframe() {
  const postMessage = vi.fn();
  const spy = vi
    .spyOn(HTMLIFrameElement.prototype, "contentWindow", "get")
    .mockReturnValue({ postMessage } as unknown as Window);
  return { postMessage, spy };
}

function fireReady() {
  window.dispatchEvent(
    new MessageEvent("message", {
      origin: ORIGIN,
      source: document.querySelector<HTMLIFrameElement>(
        "iframe.quackback-widget-iframe",
      )?.contentWindow,
      data: { type: "quackback:ready" },
    }),
  );
}

describe("sdk", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.head.innerHTML = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ theme: {} }) })),
    );
    // The panel preloads in an idle slot; flush it synchronously so tests can
    // keep asserting the iframe right after init. Deferral itself is covered
    // by its own test below.
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((cb: () => void) => {
        cb();
        return 1;
      }),
    );
    vi.stubGlobal("cancelIdleCallback", vi.fn());
  });
  afterEach(() => {
    sdk?.dispatch("destroy");
    sdk = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as { __QUACKBACK_CONFIG__?: unknown }).__QUACKBACK_CONFIG__;
  });

  it("init creates a launcher and iframe", () => {
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(
      document.querySelector('button[aria-label="Open feedback widget"]'),
    ).not.toBeNull();
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
  });

  it("init with { launcher: false } does not create a button", () => {
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcher: false,
      preload: "idle",
    });
    expect(
      document.querySelector('button[aria-label="Open feedback widget"]'),
    ).toBeNull();
  });

  it("a repeat init re-applies launcher: false", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(
      document.querySelector('button[aria-label="Open feedback widget"]'),
    ).not.toBeNull();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcher: false,
      preload: "idle",
    });
    expect(
      document.querySelector('button[aria-label="Open feedback widget"]'),
    ).toBeNull();
  });

  it("a repeat init moves an existing launcher to the new placement", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      placement: "left",
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(btn.style.left).toBe("20px");
    expect(btn.style.right).toBe("");
  });

  it("a repeat init that throws leaves the existing instance intact", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(() =>
      sdk.dispatch("init", { instanceUrl: "not a url", workspace: WORKSPACE }),
    ).toThrow();
    // The good first instance is untouched.
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
  });

  it("init defaults identity to anonymous once iframe is ready", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    expect(postMessage).toHaveBeenCalledWith(
      { type: "quackback:identify", data: { anonymous: true } },
      ORIGIN,
    );
    spy.mockRestore();
  });

  it("init with bundled identity sends it to iframe", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      identity: { id: "u1", email: "a@b.c", name: "Ada" },
      preload: "idle",
    });
    fireReady();
    expect(postMessage).toHaveBeenCalledWith(
      {
        type: "quackback:identify",
        data: { id: "u1", email: "a@b.c", name: "Ada" },
      },
      ORIGIN,
    );
    spy.mockRestore();
  });

  it("identify sends the payload after ready", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source:
          document.querySelector<HTMLIFrameElement>("iframe")?.contentWindow,
        data: { type: "quackback:identify-result", success: true, user: null },
      }),
    );
    sdk.dispatch("identify", { id: "u2", email: "b@c.d" });
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "quackback:identify", data: { id: "u2", email: "b@c.d" } },
      ORIGIN,
    );
    spy.mockRestore();
  });

  it("logout sends null identify and keeps the launcher visible", () => {
    const { spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    sdk.dispatch("logout");
    const launcher = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(launcher).not.toBeNull();
    expect(launcher.style.display).not.toBe("none");
    spy.mockRestore();
  });

  it("keeps the closed panel out of the tab order and names the frame", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const iframe = document.querySelector(
      "iframe.quackback-widget-iframe",
    ) as HTMLIFrameElement;
    const panel = iframe.parentElement as HTMLElement;
    expect(iframe.title).toBe("Help");
    expect(panel.inert).toBe(true);
    sdk.dispatch("open");
    expect(panel.inert).toBe(false);
    sdk.dispatch("close");
    expect(panel.inert).toBe(true);
  });

  it("names the frame in the visitor language", () => {
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      locale: "de",
      preload: "idle",
    });
    expect(
      (
        document.querySelector(
          "iframe.quackback-widget-iframe",
        ) as HTMLIFrameElement
      ).title,
    ).toBe("Hilfe");
  });

  it("keeps a close control available while the iframe is loading", () => {
    stubIframe();
    window.__QUACKBACK_CONFIG__ = {};
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    sdk.dispatch("open");
    const launcher = document.querySelector<HTMLButtonElement>(
      ".quackback-launcher",
    )!;
    expect(launcher.style.visibility).toBe("hidden");
    expect(launcher.inert).toBe(true);
    document
      .querySelector<HTMLButtonElement>(".quackback-panel-close")!
      .click();
    expect(sdk.isOpen()).toBe(false);
    expect(launcher.style.visibility).toBe("visible");
    expect(launcher.inert).toBe(false);
    sdk.dispatch("open");
    fireReady();
    expect(document.querySelector(".quackback-panel-close")).toBeNull();
    expect(document.querySelector("iframe")!.src).toBe(
      `${ORIGIN}/api/quills-public/acme/widget?showClose=1`,
    );
  });

  it("isOpen tracks panel state", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(sdk.isOpen()).toBe(false);
    sdk.dispatch("open");
    expect(sdk.isOpen()).toBe(true);
    sdk.dispatch("close");
    expect(sdk.isOpen()).toBe(false);
  });

  it("getUser / isIdentified reflect identify-result messages", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(sdk.getUser()).toBeNull();
    expect(sdk.isIdentified()).toBe(false);
    fireReady();
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source: document.querySelector<HTMLIFrameElement>(
          "iframe.quackback-widget-iframe",
        )?.contentWindow,
        data: {
          type: "quackback:identify-result",
          success: true,
          user: { id: "u1", name: "Ada", email: "a@b.c" },
        },
      }),
    );
    expect(sdk.getUser()).toEqual({ id: "u1", name: "Ada", email: "a@b.c" });
    expect(sdk.isIdentified()).toBe(true);
    sdk.dispatch("logout");
    expect(sdk.getUser()).toBeNull();
    expect(sdk.isIdentified()).toBe(false);
  });

  it("shows one signed reply bubble and opens the confirmed thread", async () => {
    const { postMessage } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    const fire = (data: unknown) =>
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: ORIGIN,
          source: document.querySelector<HTMLIFrameElement>(
            "iframe.quackback-widget-iframe",
          )?.contentWindow,
          data,
        }),
      );
    fire({
      type: "quackback:identify-result",
      success: true,
      user: { id: "write-user", name: "Ada", email: "a@b.c" },
    });
    const input = {
      body: "Can we help?",
      teammateId: "principal_abc",
      signature: "signed",
    };
    const sent = sdk.dispatch("write", input);
    expect(postMessage).toHaveBeenCalledWith(
      { type: "quackback:write", data: { ...input, id: "1" } },
      ORIGIN,
    );
    const receipt = {
      type: "quackback:write-result",
      success: true,
      preview: "Jo: Can we help?",
      avatarUrl: "https://example.test/jo.png",
      conversationId: "conversation_abc",
      messageId: "conversation_msg_abc",
    };
    fire({ ...receipt, id: "1" });
    expect(await sent).toMatchObject({
      success: true,
      conversationId: receipt.conversationId,
    });
    const bubble = document.querySelector<HTMLElement>(".quackback-bubble")!;
    expect(bubble.textContent).toContain("Jo: Can we help?");
    expect(bubble.querySelector("img")?.src).toBe(receipt.avatarUrl);
    bubble.querySelector("button")!.click();
    expect(postMessage).toHaveBeenCalledWith(
      {
        type: "quackback:open",
        data: { conversationId: receipt.conversationId },
      },
      ORIGIN,
    );
    sdk.dispatch("close");
    const again = sdk.dispatch("write", input);
    fire({ ...receipt, id: "2" });
    expect(await again).toMatchObject({ success: true });
    expect(bubble.style.display).toBe("none");
    const pending = sdk.dispatch("write", input);
    sdk.dispatch("logout");
    fire({ ...receipt, id: "3" });
    expect(await pending).toEqual({ success: false });
    expect(bubble.style.display).toBe("none");
    sdk.dispatch("destroy");
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: "second",
      preload: "idle",
    });
    fireReady();
    fire({
      type: "quackback:identify-result",
      success: true,
      user: { id: "write-user", name: "Ada", email: "a@b.c" },
    });
    const second = sdk.dispatch("write", input);
    fire({ ...receipt, id: "4" });
    expect(await second).toMatchObject({ success: true });
    expect(
      document.querySelector<HTMLElement>(".quackback-bubble")!.style.display,
    ).not.toBe("none");
  });

  it("open emits an open event with view context", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const seen: unknown[] = [];
    sdk.dispatch("on", "open", (payload: unknown) => seen.push(payload));
    sdk.dispatch("open", { view: "new-post", title: "Bug:" });
    expect(seen).toHaveLength(1);
    expect((seen[0] as { view: string }).view).toBe("new-post");
  });

  it("open passes deep-link fields to the iframe", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    sdk.dispatch("open", { postId: "post_01h" });
    expect(postMessage).toHaveBeenCalledWith(
      { type: "quackback:open", data: { postId: "post_01h" } },
      ORIGIN,
    );
    sdk.dispatch("open", {
      view: "new-post",
      title: "Bug:",
      body: "steps",
      board: "bug-reports",
    });
    expect(postMessage).toHaveBeenLastCalledWith(
      {
        type: "quackback:open",
        data: {
          view: "new-post",
          title: "Bug:",
          body: "steps",
          board: "bug-reports",
        },
      },
      ORIGIN,
    );
    spy.mockRestore();
  });

  it("open forwards the messages and tickets views to the iframe", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    sdk.dispatch("open", { view: "messages" });
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "quackback:open", data: { view: "messages" } },
      ORIGIN,
    );
    sdk.dispatch("open", { view: "tickets" });
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "quackback:open", data: { view: "tickets" } },
      ORIGIN,
    );
    spy.mockRestore();
  });

  it("open event carries the messages and tickets views", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const seen: Array<{ view?: string }> = [];
    sdk.dispatch("on", "open", (payload: { view?: string }) =>
      seen.push(payload),
    );
    sdk.dispatch("open", { view: "messages" });
    sdk.dispatch("open", { view: "tickets" });
    expect(seen.map((payload) => payload.view)).toEqual([
      "messages",
      "tickets",
    ]);
  });

  it("shares only as much of the page address as pageUrl allows", () => {
    const { postMessage } = stubIframe();
    window.history.replaceState(null, "", "/billing?token=secret");
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      pageUrl: "origin",
      preload: "idle",
    });
    fireReady();
    sdk.dispatch("metadata", { plan: "pro" });
    expect(postMessage).toHaveBeenLastCalledWith(
      {
        type: "quackback:metadata",
        data: { plan: "pro", pageUrl: window.location.origin },
      },
      ORIGIN,
    );
    sdk.dispatch("destroy");
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      pageUrl: "none",
      preload: "idle",
    });
    fireReady();
    sdk.dispatch("metadata", { plan: "pro" });
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "quackback:metadata", data: { plan: "pro" } },
      ORIGIN,
    );
  });

  it("metadata merges and sends to iframe", () => {
    const { postMessage, spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    // The page URL goes with the metadata, without its query and fragment.
    window.history.replaceState(null, "", "/billing?token=secret#part");
    const pageUrl = `${window.location.origin}/billing`;
    sdk.dispatch("metadata", { page: "/settings", app_version: "2.4.1" });
    expect(postMessage).toHaveBeenCalledWith(
      {
        type: "quackback:metadata",
        data: { page: "/settings", app_version: "2.4.1", pageUrl },
      },
      ORIGIN,
    );
    sdk.dispatch("metadata", { page: null });
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "quackback:metadata", data: { app_version: "2.4.1", pageUrl } },
      ORIGIN,
    );
    // Each open sends the current page first, for single-page apps.
    window.history.replaceState(null, "", "/settings");
    sdk.dispatch("open");
    expect(postMessage).toHaveBeenCalledWith(
      {
        type: "quackback:metadata",
        data: {
          app_version: "2.4.1",
          pageUrl: `${window.location.origin}/settings`,
        },
      },
      ORIGIN,
    );
    expect(JSON.stringify(postMessage.mock.calls)).not.toContain("secret");
    window.history.replaceState(null, "", "/");
    spy.mockRestore();
  });

  it("captures the host page only for the open panel and answers with the request ID", async () => {
    const { postMessage, spy } = stubIframe();
    const image = new Blob(["png"], { type: "image/png" });
    vi.mocked(capturePage).mockResolvedValue(image);
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    const ask = (id: string) =>
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: ORIGIN,
          source: document.querySelector<HTMLIFrameElement>(
            "iframe.quackback-widget-iframe",
          )?.contentWindow,
          data: { type: "quackback:capture", id },
        }),
      );
    const answer = (id: string) =>
      postMessage.mock.calls.find(
        ([message]) =>
          message.type === "quackback:capture-result" && message.data.id === id,
      )?.[0];
    // A closed panel never captures.
    ask("closed");
    await vi.waitFor(() =>
      expect(answer("closed")).toEqual({
        type: "quackback:capture-result",
        data: { id: "closed", image: null },
      }),
    );
    expect(capturePage).not.toHaveBeenCalled();
    sdk.dispatch("open");
    ask("capture-1");
    await vi.waitFor(() =>
      expect(answer("capture-1")).toEqual({
        type: "quackback:capture-result",
        data: { id: "capture-1", image },
      }),
    );
    // The widget's own elements are never rendered.
    const own = vi.mocked(capturePage).mock.calls[0]![0];
    expect(own(document.querySelector("iframe.quackback-widget-iframe")!)).toBe(
      true,
    );
    expect(own(document.body)).toBe(false);
    // A failed capture answers null; a malformed request ID is ignored.
    vi.mocked(capturePage).mockRejectedValueOnce(new Error("tainted"));
    ask("capture-2");
    await vi.waitFor(() => expect(answer("capture-2")?.data.image).toBeNull());
    ask("../bad id");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(answer("../bad id")).toBeUndefined();
    spy.mockRestore();
  });

  it("hideLauncher hides the button; showLauncher shows it again", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const launcher = () =>
      document.querySelector(
        'button[aria-label="Open feedback widget"]',
      ) as HTMLButtonElement | null;
    sdk.dispatch("hideLauncher");
    expect(launcher()?.style.display).toBe("none");
    sdk.dispatch("showLauncher");
    expect(launcher()?.style.display).toBe("flex");
  });

  it("launcher starts hidden and reveals as soon as the config fetch resolves", async () => {
    stubIframe();
    let resolveFetch!: (value: unknown) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(btn.style.opacity).toBe("0");
    resolveFetch({ ok: true, json: async () => ({ theme: {} }) });
    // Let the fetch → json → applyServerConfig → finally chain settle. Colors
    // are applied before the reveal, so there is no flash to wait out.
    await new Promise((r) => setTimeout(r, 0));
    expect(btn.style.opacity).toBe("1");
  });

  it("baked __QUACKBACK_CONFIG__ reveals the launcher instantly without a config fetch", () => {
    stubIframe();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    window.__QUACKBACK_CONFIG__ = {
      theme: {
        lightPrimary: "#ff0000",
        lightPrimaryForeground: "#ffffff",
        themeMode: "light",
      },
      launcherGreeting: "Hi there!",
    };
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(btn.style.opacity).toBe("1");
    expect(btn.style.backgroundColor).toBe("#ff0000");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("panel creation waits for the idle slot; open() forces it immediately", () => {
    stubIframe();
    // Capture the idle callback instead of flushing it synchronously.
    let idleCb: (() => void) | null = null;
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((cb: () => void) => {
        idleCb = cb;
        return 1;
      }),
    );
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(document.querySelector("iframe.quackback-widget-iframe")).toBeNull();
    sdk.dispatch("open");
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    // The idle slot firing later must not create a second panel.
    idleCb?.();
    expect(
      document.querySelectorAll("iframe.quackback-widget-iframe"),
    ).toHaveLength(1);
  });

  it("launcher reveals via fallback timer if config fetch never resolves", async () => {
    vi.useFakeTimers();
    stubIframe();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    ); // never resolves
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(btn.style.opacity).toBe("0");
    vi.advanceTimersByTime(1800);
    expect(btn.style.opacity).toBe("1");
    vi.useRealTimers();
  });

  it.each([
    [
      "the widget is off",
      {
        ok: true,
        status: 200,
        json: async () => ({ enabled: false, config: null }),
      },
    ],
    [
      "the workspace does not exist",
      { ok: false, status: 404, json: async () => ({}) },
    ],
  ])(
    "shows no launcher when %s, even after the fallback reveal",
    async (_case, reply) => {
      vi.useFakeTimers();
      stubIframe();
      let resolveFetch!: (value: unknown) => void;
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise((resolve) => (resolveFetch = resolve))),
      );
      sdk = createSDK();
      sdk.dispatch("init", {
        instanceUrl: ORIGIN,
        workspace: WORKSPACE,
        preload: "idle",
      });
      vi.advanceTimersByTime(1800);
      expect(document.querySelector(".quackback-launcher")).not.toBeNull();
      resolveFetch(reply);
      await vi.runAllTimersAsync();
      expect(document.querySelector(".quackback-launcher")).toBeNull();
      // open() still answers the host app: the panel says the widget is unavailable.
      sdk.dispatch("open");
      expect(
        document.querySelector("iframe.quackback-widget-iframe"),
      ).not.toBeNull();
      vi.useRealTimers();
    },
  );

  it("init throws on non-http(s) instanceUrl (javascript: scheme)", () => {
    sdk = createSDK();
    expect(() =>
      sdk.dispatch("init", {
        instanceUrl: "javascript:alert(1)",
        workspace: WORKSPACE,
        preload: "idle",
      }),
    ).toThrow(/instanceUrl must be an http/);
  });

  it("init throws on malformed instanceUrl", () => {
    sdk = createSDK();
    expect(() =>
      sdk.dispatch("init", { instanceUrl: "not a url", workspace: WORKSPACE }),
    ).toThrow(/instanceUrl must be an http/);
  });

  it.each([undefined, "", "../acme", "acme/widget", "a b"])(
    "init throws on an invalid workspace: %j",
    (workspace) => {
      sdk = createSDK();
      expect(() =>
        sdk!.dispatch("init", { instanceUrl: ORIGIN, workspace }),
      ).toThrow();
      expect(document.querySelector("iframe")).toBeNull();
    },
  );

  it("navigate opens http(s) URLs with noopener,noreferrer", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source: document.querySelector<HTMLIFrameElement>(
          "iframe.quackback-widget-iframe",
        )?.contentWindow,
        data: { type: "quackback:navigate", url: "https://example.com/thing" },
      }),
    );
    expect(openSpy).toHaveBeenCalledWith(
      "https://example.com/thing",
      "_blank",
      "noopener,noreferrer",
    );
    openSpy.mockRestore();
  });

  it("navigate ignores javascript: URLs", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source: document.querySelector<HTMLIFrameElement>(
          "iframe.quackback-widget-iframe",
        )?.contentWindow,
        data: { type: "quackback:navigate", url: "javascript:alert(1)" },
      }),
    );
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it("destroy removes the iframe and launcher", () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    sdk.dispatch("destroy");
    expect(document.querySelector("iframe.quackback-widget-iframe")).toBeNull();
    expect(
      document.querySelector('button[aria-label="Open feedback widget"]'),
    ).toBeNull();
  });

  it("an iframe unread count drives the launcher badge and unread subscribers", () => {
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    const handler = vi.fn();
    sdk.dispatch("on", "unread", handler);

    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source: document.querySelector<HTMLIFrameElement>(
          "iframe.quackback-widget-iframe",
        )?.contentWindow,
        data: { type: "quackback:unread", count: 5 },
      }),
    );

    // Host subscribers get the count...
    expect(handler).toHaveBeenCalledWith({ count: 5 });
    // ...and the launcher shows the badge and announces the unread count.
    const launcherBtn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    expect(launcherBtn.getAttribute("aria-label")).toContain("5 unread");
    const badge = launcherBtn.lastElementChild as HTMLElement;
    expect(badge.style.display).toBe("flex");
    expect(badge.textContent).toBe("5");
  });
});

describe("sdk server-driven launcher config", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.head.innerHTML = "";
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((cb: () => void) => {
        cb();
        return 1;
      }),
    );
    vi.stubGlobal("cancelIdleCallback", vi.fn());
  });
  afterEach(() => {
    sdk?.dispatch("destroy");
    sdk = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as { __QUACKBACK_CONFIG__?: unknown }).__QUACKBACK_CONFIG__;
  });

  it("server config position and label reach the launcher, overriding init placement", () => {
    stubIframe();
    window.__QUACKBACK_CONFIG__ = {
      position: "left",
      launcherLabel: "Chat with us",
    };
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      placement: "right",
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Chat with us"]',
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.style.left).toBe("20px");
    expect(btn.style.right).toBe("");
    expect(btn.textContent).toContain("Chat with us");
  });

  it("a fetched server config positions and labels the launcher", async () => {
    stubIframe();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          enabled: true,
          config: { position: "left", launcherLabel: "Feedback" },
        }),
      })),
    );
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    await new Promise((r) => setTimeout(r, 0));
    const btn = document.querySelector(
      'button[aria-label="Feedback"]',
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.style.left).toBe("20px");
  });

  it("no server position keeps the init placement", () => {
    stubIframe();
    window.__QUACKBACK_CONFIG__ = { theme: {} };
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      placement: "left",
      preload: "idle",
    });
    const btn = document.querySelector(
      'button[aria-label="Open feedback widget"]',
    ) as HTMLButtonElement;
    expect(btn.style.left).toBe("20px");
  });

  it("hideLauncher hides both the button and the greeting bubble, and showLauncher restores them", () => {
    stubIframe();
    window.__QUACKBACK_CONFIG__ = {
      launcherLabel: "Support",
      launcherGreeting: "Need help?",
    };
    sdk = createSDK();
    sdk.dispatch("init", { instanceUrl: ORIGIN, workspace: WORKSPACE });
    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    const greetingBtn = [...document.querySelectorAll("button")].find((el) =>
      el.textContent?.includes("Need help?"),
    );
    const bubble = greetingBtn?.parentElement as HTMLElement;
    expect(btn.style.display).toBe("flex");
    expect(bubble.style.display).toBe("flex");

    sdk.dispatch("hideLauncher");
    expect(btn.style.display).toBe("none");
    expect(bubble.style.display).toBe("none");

    sdk.dispatch("showLauncher");
    expect(btn.style.display).toBe("flex");
    expect(bubble.style.display).toBe("flex");
  });

  it("showLauncher creates and reveals the launcher even after init({ launcher: false })", () => {
    stubIframe();
    window.__QUACKBACK_CONFIG__ = {
      launcherLabel: "Support",
      launcherGreeting: "Welcome!",
    };
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcher: false,
    });
    expect(document.querySelector("button.quackback-launcher")).toBeNull();

    sdk.dispatch("showLauncher");
    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain("Support");
    expect(btn.style.opacity).toBe("1");
  });

  it("calling setLocale right after init still applies fetched server config and reveals the launcher", async () => {
    stubIframe();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          enabled: true,
          config: {
            position: "left",
            launcherLabel: "Support",
            launcherGreeting: "Need help?",
          },
        }),
      })),
    );
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    sdk.dispatch("setLocale", "fr");
    await new Promise((r) => setTimeout(r, 0));
    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain("Support");
    expect(btn.style.opacity).toBe("1");
    expect(btn.style.left).toBe("20px");
  });

  it("preserves pre-init setTheme, setLocale, and identify when init omits them", () => {
    const { postMessage } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("setTheme", "dark");
    sdk.dispatch("setLocale", "fr");
    void sdk.dispatch("identify", { ssoToken: "signed-before-init" });
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });

    expect(sdk.getState().theme).toBe("dark");
    expect(sdk.getState().locale).toBe("fr");

    fireReady();

    expect(postMessage).toHaveBeenCalledWith(
      {
        type: "quackback:identify",
        data: { ssoToken: "signed-before-init" },
      },
      ORIGIN,
    );
    expect(postMessage).toHaveBeenCalledWith(
      { type: "quackback:locale", data: "fr" },
      ORIGIN,
    );
    expect(postMessage).toHaveBeenCalledWith(
      { type: "quackback:theme", data: "dark" },
      ORIGIN,
    );
  });

  it("keeps the launcher hidden when hideLauncher is called before init, and keeps btn.inert after close()", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          enabled: true,
          config: { launcherGreeting: "Hello!" },
        }),
      })),
    );
    sdk = createSDK();
    sdk.dispatch("hideLauncher");
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    await new Promise((r) => setTimeout(r, 0));

    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    const bubble = document.querySelector(
      ".quackback-greeting",
    ) as HTMLDivElement | null;
    expect(btn.style.display).toBe("none");
    expect(btn.inert).toBe(true);
    expect(bubble).not.toBeNull();
    expect(bubble!.style.display).toBe("none");

    sdk.dispatch("close");
    expect(btn.inert).toBe(true);

    sdk.dispatch("showLauncher");
    expect(btn.style.display).toBe("flex");
    expect(btn.inert).toBe(false);
  });

  it("does not resurrect a launcher via showLauncher when the workspace widget is disabled, and settles pending identify()", async () => {
    stubIframe();
    let resolveConfig!: () => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((resolve) => {
            resolveConfig = () =>
              resolve({
                ok: true,
                json: async () => ({ enabled: false }),
              });
          }),
      ),
    );
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();
    const pending = sdk.dispatch("identify", {
      ssoToken: "tok",
    }) as Promise<{ success: boolean; user: unknown; error?: string }>;
    resolveConfig();
    await new Promise((r) => setTimeout(r, 0));

    expect(document.querySelector("button.quackback-launcher")).toBeNull();
    await expect(pending).resolves.toEqual({
      success: false,
      user: null,
      error: "Widget disabled",
    });

    sdk.dispatch("showLauncher");
    expect(document.querySelector("button.quackback-launcher")).toBeNull();
  });

  it("rejects an invalid launcher selector without destroying an active widget", () => {
    sdk = createSDK();
    const errors: Array<{ code: string; message: string }> = [];
    sdk.dispatch("on", "error", (e: { code: string; message: string }) =>
      errors.push(e),
    );
    sdk.dispatch("init", { instanceUrl: ORIGIN, workspace: WORKSPACE });
    const initialLauncher = document.querySelector("button.quackback-launcher");
    expect(initialLauncher).not.toBeNull();

    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcher: { selector: "[invalid" },
    });
    expect(errors).toContainEqual(
      expect.objectContaining({ code: "INVALID_OPTIONS" }),
    );
    expect(document.querySelector("button.quackback-launcher")).toBe(
      initialLauncher,
    );
  });

  it("preserves unread count when showLauncher creates a launcher after init({ launcher: false })", async () => {
    stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcher: false,
      preload: "idle",
    });
    fireReady();
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source: document.querySelector<HTMLIFrameElement>(
          "iframe.quackback-widget-iframe",
        )?.contentWindow,
        data: { type: "quackback:unread", count: 4 },
      }),
    );
    await new Promise((r) => setTimeout(r, 0));

    sdk.dispatch("showLauncher");
    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.textContent).toContain("4");
  });

  it("resets launcher colors to defaults when switching dark->light with null lightPrimary, and updates iframe title on setLocale", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          enabled: true,
          config: {
            theme: {
              lightPrimary: null,
              lightPrimaryForeground: null,
              darkPrimary: "#112233",
              darkPrimaryForeground: "#fafafa",
              themeMode: "dark",
            },
          },
        }),
      })),
    );
    sdk = createSDK();
    sdk.dispatch("setLocale", "de");
    expect(sdk.getState().locale).toBe("de");
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    await new Promise((r) => setTimeout(r, 0));

    const btn = document.querySelector(
      "button.quackback-launcher",
    ) as HTMLButtonElement;
    const darkBg = btn.style.backgroundColor;
    expect(darkBg).not.toBe("");

    sdk.dispatch("setTheme", "light");
    expect(btn.style.backgroundColor).not.toBe(darkBg);

    sdk.dispatch("setLocale", "fr");
    const iframe = document.querySelector(
      "iframe.quackback-widget-iframe",
    ) as HTMLIFrameElement;
    expect(iframe.getAttribute("title")).toBe("Aide");
  });

  it("auto-opens on unread announcement even when server style is none, unless host disables announcements", () => {
    const { spy } = stubIframe();
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
    });
    fireReady();

    // Server sends auto-open (open: true) with style: "none" -> panel must still open.
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source:
          document.querySelector<HTMLIFrameElement>("iframe")?.contentWindow,
        data: {
          type: "quackback:announce",
          entryId: "c1",
          title: "Major Release",
          open: true,
          style: "none",
        },
      }),
    );
    expect(sdk.isOpen()).toBe(true);
    sdk.dispatch("close");

    // Host explicitly sets announcements: "none" -> suppresses auto-open too.
    sdk.dispatch("destroy");
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      preload: "idle",
      announcements: "none",
    });
    fireReady();
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: ORIGIN,
        source:
          document.querySelector<HTMLIFrameElement>("iframe")?.contentWindow,
        data: {
          type: "quackback:announce",
          entryId: "c2",
          title: "Suppressed Release",
          open: true,
          style: "card",
        },
      }),
    );
    expect(sdk.isOpen()).toBe(false);
    spy.mockRestore();
  });
});

describe("sdk facade click-to-load default (#316)", () => {
  afterEach(() => {
    sdk?.dispatch("destroy");
    sdk = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
    document.head.innerHTML = "";
  });

  it("makes zero network requests and mounts no iframe before visitor interaction", () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ enabled: true, config: {} }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    sdk = createSDK();
    sdk.dispatch("init", { instanceUrl: ORIGIN, workspace: WORKSPACE });

    const btn = document.querySelector<HTMLButtonElement>(
      ".quackback-launcher",
    );
    expect(btn).not.toBeNull();
    expect(btn?.style.opacity).toBe("1");
    expect(document.querySelector("iframe")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    // Hover/focus warms server config without mounting the iframe yet.
    btn!.dispatchEvent(new Event("pointerenter"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(document.querySelector("iframe")).toBeNull();

    // Clicking the launcher mounts and opens the iframe on demand.
    btn!.click();
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    expect(sdk.isOpen()).toBe(true);
  });

  it("applies init launcherIconUrl immediately and updates it from server config (#95)", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        enabled: true,
        config: { launcherIconUrl: "https://cdn.acme.com/server-icon.png" },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    sdk = createSDK();
    sdk.dispatch("init", {
      instanceUrl: ORIGIN,
      workspace: WORKSPACE,
      launcherIconUrl: "https://cdn.acme.com/init-icon.png",
    });

    const btn = document.querySelector<HTMLButtonElement>(
      ".quackback-launcher",
    );
    expect(btn?.querySelector("img")?.src).toBe(
      "https://cdn.acme.com/init-icon.png",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    // Hover warms server config and swaps in the server-configured icon.
    btn!.dispatchEvent(new Event("pointerenter"));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(btn?.querySelector("img")?.src).toBe(
      "https://cdn.acme.com/server-icon.png",
    );
  });
});
