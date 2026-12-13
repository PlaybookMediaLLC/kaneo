import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vite-plus/test";
import { render, cleanup, waitFor, act } from "@testing-library/react";
import {
  Albus,
  AlbusSupportAgent,
  AlbusWidget,
  Quills,
  QuillsWidget,
} from "../../src/react/index.js";

const ORIGIN = "https://feedback.acme.com";

beforeEach(() => {
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({}) })),
  );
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
  cleanup();
  Quills.destroy();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("QuillsWidget / AlbusWidget", () => {
  it("exports Albus aliases pointing to the Quills implementations", () => {
    expect(Albus).toBe(Quills);
    expect(AlbusWidget).toBe(QuillsWidget);
    expect(typeof AlbusSupportAgent).toBe("function");
  });

  it("defaults preload to idle when getIdentityToken is provided and retries once on identify failure", async () => {
    const init = vi.spyOn(Quills, "init");
    const identify = vi.spyOn(Quills, "identify");
    let identifyHandler:
      | ((payload: {
          success: boolean;
          user: null;
          anonymous: boolean;
          error?: string;
        }) => void)
      | null = null;
    const origOn = Quills.on.bind(Quills);
    vi.spyOn(Quills, "on").mockImplementation((name, handler) => {
      if (name === "identify") {
        identifyHandler = handler as typeof identifyHandler;
      }
      return origOn(name, handler);
    });

    const getIdentityToken = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce("expired-jwt")
      .mockResolvedValueOnce("fresh-jwt");

    const { unmount } = render(
      <AlbusWidget
        instanceUrl={ORIGIN}
        workspace="acme"
        getIdentityToken={getIdentityToken}
        identityKey="u1"
      />,
    );

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ preload: "idle" }),
    );
    await waitFor(() =>
      expect(identify).toHaveBeenCalledWith({ ssoToken: "expired-jwt" }),
    );

    // Simulate the iframe reporting an expired/rejected JWT once.
    act(() => {
      identifyHandler?.({
        success: false,
        user: null,
        anonymous: false,
        error: "TOKEN_EXPIRED",
      });
    });

    await waitFor(() =>
      expect(identify).toHaveBeenCalledWith({ ssoToken: "fresh-jwt" }),
    );
    expect(getIdentityToken).toHaveBeenCalledTimes(2);

    // A second consecutive failure does not trigger an infinite refresh loop.
    act(() => {
      identifyHandler?.({
        success: false,
        user: null,
        anonymous: false,
        error: "TOKEN_EXPIRED",
      });
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(getIdentityToken).toHaveBeenCalledTimes(2);

    unmount();
  });
});
