import { locks } from "node:worker_threads";
import { afterEach, expect, it, vi } from "vite-plus/test";

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "locks");
  vi.resetModules();
});

it.each([
  {
    operation: "verify-totp",
    otherTab: true,
    sharedLock: true,
    revoked: false,
  },
  { operation: "disable", otherTab: true, sharedLock: true, revoked: false },
  {
    operation: "verify-totp",
    otherTab: true,
    sharedLock: false,
    revoked: false,
  },
  {
    operation: "verify-totp",
    otherTab: false,
    sharedLock: false,
    revoked: false,
  },
  { operation: "verify-totp", otherTab: true, sharedLock: true, revoked: true },
  { operation: "disable", otherTab: true, sharedLock: false, revoked: true },
])(
  "rechecks the session after $operation (other tab = $otherTab, locks = $sharedLock, revoked = $revoked)",
  async ({ operation, otherTab, sharedLock, revoked }) => {
    if (sharedLock)
      Object.defineProperty(navigator, "locks", {
        configurable: true,
        value: locks,
      });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let rotated = false;
    const checks: boolean[] = [];
    const request = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : String(input))
        .pathname;
      if (path.endsWith("/get-session")) {
        checks.push(rotated);
        return Response.json(
          rotated && !revoked
            ? { user: { id: "same-user" }, session: { id: "fresh" } }
            : null,
        );
      }
      if (path.endsWith("/two-factor/" + operation)) {
        await pending;
        rotated = true;
        if (revoked)
          return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
        return Response.json({ status: true });
      }
      throw new Error(path);
    });
    vi.stubGlobal("fetch", request);
    const { authClient } = await import("./auth-client");
    if (otherTab) vi.resetModules();
    const socket = (await import("./auth-client")).authClient;
    const updating =
      operation === "verify-totp"
        ? authClient.twoFactor.verifyTotp({ code: "123456" })
        : authClient.$fetch("/two-factor/disable", {
            method: "POST",
            body: { code: "123456" },
          });
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    // Closing the old socket sends 4001 before the rotating response reaches this browser.
    const recheck = socket.getSession();
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    const result = await updating;
    const { data } = await recheck;
    if (revoked) {
      expect(result.error?.status).toBe(401);
      expect(data).toBeNull();
    } else expect(data?.session.id).toBe("fresh");
    expect(checks).toEqual([true]);
  },
);

it("keeps the verification response if storage is revoked during a rotation", async () => {
  let marker = "";
  vi.stubGlobal("localStorage", {
    getItem: () => marker,
    setItem: (_key: string, value: string) => {
      marker = value;
    },
    removeItem: () => {
      throw new Error("storage disabled");
    },
  });
  vi.stubGlobal("fetch", async () => Response.json({ status: true }));
  const { authClient } = await import("./auth-client");
  const result = await authClient.twoFactor.verifyTotp({ code: "123456" });
  expect(result.error).toBeNull();
  expect(Number(marker)).toBeLessThanOrEqual(Date.now() + 10_000);
});
