import { StrictMode } from "react";
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vite-plus/test";
import { render, act, cleanup } from "@testing-library/react";
import { useQuillsInit } from "../../src/react/use-init";
import Quills from "../../src";

const ORIGIN = "https://feedback.acme.com";

beforeEach(() => {
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({}) })),
  );
  // Flush the SDK's idle-time panel preload synchronously so assertions can
  // check the iframe right after init.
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

describe("useQuillsInit", () => {
  it("inits the widget on mount and destroys on unmount", () => {
    const destroy = vi.spyOn(Quills, "destroy");
    function C() {
      useQuillsInit({
        instanceUrl: ORIGIN,
        workspace: "acme",
        preload: "idle",
      });
      return null;
    }
    const { unmount } = render(<C />);
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    unmount();
    expect(destroy).toHaveBeenCalled();
  });

  it("re-calls identify when the identity option changes", () => {
    const identify = vi.spyOn(Quills, "identify");
    function C({ user }: { user: { id: string; email: string } | null }) {
      useQuillsInit({
        instanceUrl: ORIGIN,
        workspace: "acme",
        identity: user ? { id: user.id, email: user.email } : undefined,
      });
      return null;
    }
    const { rerender, unmount } = render(
      <C user={{ id: "u1", email: "a@b.c" }} />,
    );
    identify.mockClear();
    act(() => rerender(<C user={{ id: "u2", email: "x@y.z" }} />));
    expect(identify).toHaveBeenCalledWith({ id: "u2", email: "x@y.z" });
    unmount();
  });

  it("does not init when shouldInitialize is false", () => {
    function C() {
      useQuillsInit({
        instanceUrl: ORIGIN,
        workspace: "acme",
        shouldInitialize: false,
      });
      return null;
    }
    render(<C />);
    expect(document.querySelector("iframe.quackback-widget-iframe")).toBeNull();
  });

  it("inits later when shouldInitialize flips to true", () => {
    function C({ enabled }: { enabled: boolean }) {
      useQuillsInit({
        instanceUrl: ORIGIN,
        workspace: "acme",
        shouldInitialize: enabled,
        preload: "idle",
      });
      return null;
    }
    const { rerender, unmount } = render(<C enabled={false} />);
    expect(document.querySelector("iframe.quackback-widget-iframe")).toBeNull();
    act(() => rerender(<C enabled={true} />));
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    unmount();
  });

  it("respects initializeDelay", () => {
    vi.useFakeTimers();
    // Fake timers replace the sync requestIdleCallback stub — restore it so
    // the panel preload still flushes inline once init fires.
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((cb: () => void) => {
        cb();
        return 1;
      }),
    );
    function C() {
      useQuillsInit({
        instanceUrl: ORIGIN,
        workspace: "acme",
        initializeDelay: 500,
        preload: "idle",
      });
      return null;
    }
    const { unmount } = render(<C />);
    expect(document.querySelector("iframe.quackback-widget-iframe")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(
      document.querySelector("iframe.quackback-widget-iframe"),
    ).not.toBeNull();
    unmount();
    vi.useRealTimers();
  });
});

it("changes user A to B and logs out on sign-out before readiness", () => {
  const identify = vi.spyOn(Quills, "identify");
  const logout = vi.spyOn(Quills, "logout");
  function C({ id }: { id?: string }) {
    useQuillsInit({
      instanceUrl: ORIGIN,
      workspace: "acme",
      identity: id ? { id, email: `${id}@test.example` } : undefined,
    });
    return null;
  }
  const { rerender, unmount } = render(<C id="a" />);
  rerender(<C id="b" />);
  expect(identify).toHaveBeenLastCalledWith({
    id: "b",
    email: "b@test.example",
  });
  rerender(<C />);
  expect(logout).toHaveBeenCalledTimes(1);
  unmount();
});

it("defaults preload to idle when an identity is supplied unless explicitly overridden", () => {
  const init = vi.spyOn(Quills, "init");
  function C({
    id,
    preload,
  }: {
    id?: string;
    preload?: "interaction" | "idle";
  }) {
    useQuillsInit({
      instanceUrl: ORIGIN,
      workspace: "acme",
      preload,
      identity: id ? { id, email: `${id}@test.example` } : undefined,
    });
    return null;
  }
  const first = render(<C id="a" />);
  expect(init).toHaveBeenLastCalledWith(
    expect.objectContaining({ preload: "idle" }),
  );
  first.unmount();

  init.mockClear();
  const second = render(<C id="a" preload="interaction" />);
  expect(init).toHaveBeenLastCalledWith(
    expect.objectContaining({ preload: "interaction" }),
  );
  second.unmount();
});

it("delayed startup uses the latest identity and ignores changes until initialized", () => {
  vi.useFakeTimers();
  vi.stubGlobal("requestIdleCallback", undefined);
  const init = vi.spyOn(Quills, "init");
  const identify = vi.spyOn(Quills, "identify");
  const logout = vi.spyOn(Quills, "logout");
  function C({
    id,
    enabled = true,
    url = ORIGIN,
  }: {
    id?: string;
    enabled?: boolean;
    url?: string;
  }) {
    useQuillsInit({
      instanceUrl: url,
      workspace: "acme",
      shouldInitialize: enabled,
      initializeDelay: 500,
      identity: id ? { id, email: `${id}@test.example` } : undefined,
    });
    return null;
  }
  const { rerender, unmount } = render(<C id="a" />);
  rerender(<C id="b" />);
  expect(identify).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(500));
  expect(init).toHaveBeenLastCalledWith(
    expect.objectContaining({
      identity: { id: "b", email: "b@test.example" },
      preload: "idle",
    }),
  );
  rerender(<C />);
  expect(logout).toHaveBeenCalledTimes(1);
  rerender(<C enabled={false} id="c" />);
  identify.mockClear();
  init.mockClear();
  act(() => vi.advanceTimersByTime(500));
  expect(init).not.toHaveBeenCalled();
  expect(identify).not.toHaveBeenCalled();
  rerender(<C enabled id="d" url="https://second.example.com" />);
  act(() => vi.advanceTimersByTime(500));
  expect(init).toHaveBeenLastCalledWith(
    expect.objectContaining({
      instanceUrl: "https://second.example.com",
      identity: { id: "d", email: "d@test.example" },
    }),
  );
  unmount();
  vi.useRealTimers();
});

it("Strict Mode leaves one instance and cancels a delayed unmount", () => {
  vi.useFakeTimers();
  vi.stubGlobal("requestIdleCallback", undefined);
  const init = vi.spyOn(Quills, "init");
  function C({ delay = 0 }: { delay?: number }) {
    useQuillsInit({
      instanceUrl: ORIGIN,
      workspace: "acme",
      initializeDelay: delay,
    });
    return null;
  }
  const mounted = render(
    <StrictMode>
      <C />
    </StrictMode>,
  );
  expect(document.querySelectorAll(".quackback-launcher")).toHaveLength(1);
  mounted.unmount();
  expect(document.querySelector(".quackback-launcher")).toBeNull();
  init.mockClear();
  const delayed = render(
    <StrictMode>
      <C delay={500} />
    </StrictMode>,
  );
  delayed.unmount();
  act(() => vi.advanceTimersByTime(500));
  expect(init).not.toHaveBeenCalled();
  vi.useRealTimers();
});

it("reactively updates theme, locale, and tracking without re-initializing", () => {
  const init = vi.spyOn(Quills, "init");
  const setTheme = vi.spyOn(Quills, "setTheme");
  const setLocale = vi.spyOn(Quills, "setLocale");
  const tracking = vi.spyOn(Quills, "tracking");
  function C({
    theme,
    locale,
    allowTracking,
  }: {
    theme?: "auto" | "light" | "dark";
    locale?: string;
    allowTracking?: boolean;
  }) {
    useQuillsInit({
      instanceUrl: ORIGIN,
      workspace: "acme",
      theme,
      locale,
      tracking: allowTracking,
    });
    return null;
  }
  const { rerender, unmount } = render(
    <C theme="dark" locale="en" allowTracking={false} />,
  );
  expect(init).toHaveBeenCalledTimes(1);
  expect(setTheme).not.toHaveBeenCalled();
  expect(setLocale).not.toHaveBeenCalled();
  expect(tracking).not.toHaveBeenCalled();

  rerender(<C theme="light" locale="fr" allowTracking={true} />);
  expect(init).toHaveBeenCalledTimes(1);
  expect(setTheme).toHaveBeenCalledWith("light");
  expect(setLocale).toHaveBeenCalledWith("fr");
  expect(tracking).toHaveBeenCalledWith(true);
  unmount();
});
