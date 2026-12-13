import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { addressHash } from "../../../apps/api/src/quills/framework/ip-block";

describe("quills/framework/ip-block", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("derives addressHash using canonical AUTH_SECRET (no hardcoded fallback)", () => {
    const secret = "a".repeat(32);
    vi.stubEnv("AUTH_SECRET", secret);
    vi.stubEnv("BETTER_AUTH_SECRET", "");

    const expected = createHmac("sha256", secret)
      .update("203.0.113.42")
      .digest("hex")
      .slice(0, 40);

    expect(addressHash("203.0.113.42")).toBe(expected);
  });

  it("fails closed outside NODE_ENV=test when no AUTH_SECRET is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("AUTH_SECRET_FILE", "");
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    vi.stubEnv("BETTER_AUTH_SECRET_FILE", "");

    expect(() => addressHash("203.0.113.42")).toThrow("AUTH_SECRET is not set");
  });
});
