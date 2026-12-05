import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { durableBrandingImageUrl } from "./files";

afterEach(() => vi.unstubAllEnvs());

describe("durableBrandingImageUrl", () => {
  it("is relative without a public API URL and null without a key", () => {
    vi.stubEnv("KANEO_API_URL", "");
    expect(durableBrandingImageUrl("ws_1", "logo", null)).toBeNull();
    expect(durableBrandingImageUrl("ws_1", "logo", "k")).toMatch(
      /^\/api\/quills-public\/ws_1\/branding\/logo\?v=[0-9a-f]{12}$/,
    );
  });

  it("is absolute under the API URL, with or without its /api suffix", () => {
    vi.stubEnv("KANEO_API_URL", "https://api.example.com/");
    const plain = durableBrandingImageUrl("ws_1", "widget_icon", "k");
    vi.stubEnv("KANEO_API_URL", "https://api.example.com/api");
    expect(durableBrandingImageUrl("ws_1", "widget_icon", "k")).toBe(plain);
    expect(plain).toMatch(
      /^https:\/\/api\.example\.com\/api\/quills-public\/ws_1\/widget\/launcher-icon\?v=/,
    );
  });
});
