import { describe, expect, it } from "vite-plus/test";
import { resolveWidgetSelfOrigin } from "./self-origin";

describe("resolveWidgetSelfOrigin", () => {
  it("upgrades http request origin to https when X-Forwarded-Proto is https", () => {
    expect(
      resolveWidgetSelfOrigin(
        "http://app.usealbus.app/api/quills-public/albus/widget/config.json",
        "https",
        {},
      ),
    ).toBe("https://app.usealbus.app");
  });

  it("handles comma-separated X-Forwarded-Proto headers from multi-hop proxies", () => {
    expect(
      resolveWidgetSelfOrigin(
        "http://app.usealbus.app/api/quills-public/albus/widget/identify",
        "https, http",
        {},
      ),
    ).toBe("https://app.usealbus.app");
  });

  it("matches configured KANEO_CLIENT_URL origin when proxy clobbers X-Forwarded-Proto", () => {
    expect(
      resolveWidgetSelfOrigin(
        "http://app.usealbus.app/api/quills-public/albus/widget/identify",
        "http",
        { KANEO_CLIENT_URL: "https://app.usealbus.app" },
      ),
    ).toBe("https://app.usealbus.app");
  });

  it("preserves local dev http origins when host does not match prod URL", () => {
    expect(
      resolveWidgetSelfOrigin(
        "http://localhost:1337/api/quills-public/demo/widget/config.json",
        undefined,
        { KANEO_CLIENT_URL: "https://app.usealbus.app" },
      ),
    ).toBe("http://localhost:1337");
  });
});
