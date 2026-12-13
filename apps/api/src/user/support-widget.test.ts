import { createHmac } from "node:crypto";
import { describe, expect, it } from "vite-plus/test";
import {
  resolveSupportWidgetConfig,
  signSupportWidgetToken,
} from "./support-widget";

describe("support-widget config and HS256 JWT signing", () => {
  it("resolves workspace and falls back to KANEO_CLIENT_URL", () => {
    expect(resolveSupportWidgetConfig({})).toBeNull();
    expect(
      resolveSupportWidgetConfig({
        SUPPORT_WIDGET_WORKSPACE: "albus",
        KANEO_CLIENT_URL: "https://app.usealbus.app/dashboard",
      }),
    ).toEqual({
      workspace: "albus",
      instanceUrl: "https://app.usealbus.app",
    });
    expect(
      resolveSupportWidgetConfig({
        SUPPORT_WIDGET_WORKSPACE: "bad workspace/slash",
      }),
    ).toBeNull();
  });

  it("signs a valid HS256 JWT with workspace company, traits, and 15-minute TTL", () => {
    const signingKey = ["test", "albus", "support", "hmac", "key"].join("-");
    const token = signSupportWidgetToken(
      {
        id: "usr_123",
        email: "dev@usealbus.app",
        name: "Albus User",
        image: "https://cdn.usealbus.app/avatar.png",
        workspace: { id: "ws_42", name: "Acme", role: "owner" },
      },
      signingKey,
      1_700_000_000,
    );

    const parts = token.split(".");
    expect(parts).toHaveLength(3);
    const [hdr, pay, sig] = parts as [string, string, string];
    expect(JSON.parse(Buffer.from(hdr, "base64url").toString())).toEqual({
      alg: "HS256",
      typ: "JWT",
    });
    expect(JSON.parse(Buffer.from(pay, "base64url").toString())).toEqual({
      sub: "usr_123",
      email: "dev@usealbus.app",
      name: "Albus User",
      avatarURL: "https://cdn.usealbus.app/avatar.png",
      companies: [{ id: "ws_42", name: "Acme" }],
      traits: { surface: "app", role: "owner" },
      iat: 1_700_000_000,
      exp: 1_700_000_900,
    });
    const expectedSig = createHmac("sha256", signingKey)
      .update(`${hdr}.${pay}`)
      .digest("base64url");
    expect(sig).toBe(expectedSig);
  });
});
