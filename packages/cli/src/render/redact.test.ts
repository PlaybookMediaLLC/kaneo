import { describe, expect, it } from "vite-plus/test";
import { redactDeep, redactSecrets } from "./redact.js";

describe("redactSecrets", () => {
  it("masks Bearer tokens, widget secrets, install codes, and sk keys", () => {
    const input = [
      "Authorization: Bearer tok_super_secret_123456",
      "widget=wgt_abc123XYZ_99",
      "install=qbi_install_code_456",
      "openai=sk-proj-1234567890abcdef",
      "anthropic=sk-ant-api03-abcdefghijklmno",
    ].join(" | ");

    const output = redactSecrets(input);
    expect(output).not.toContain("tok_super_secret_123456");
    expect(output).not.toContain("wgt_abc123XYZ_99");
    expect(output).not.toContain("qbi_install_code_456");
    expect(output).not.toContain("sk-proj-1234567890abcdef");
    expect(output).not.toContain("sk-ant-api03-abcdefghijklmno");
    expect(output).toContain("Bearer [REDACTED]");
    expect(output).toContain("[REDACTED:wgt]");
    expect(output).toContain("[REDACTED:qbi]");
    expect(output).toContain("[REDACTED:sk]");
  });

  it("completely redacts base64 tokens ending in = and base64url codes ending in -", () => {
    const bearerOut = redactSecrets("Authorization: Bearer abc123==");
    expect(bearerOut).toBe("Authorization: Bearer [REDACTED]");
    expect(bearerOut).not.toContain("abc123");
    expect(bearerOut).not.toContain("==");

    const qbiOut = redactSecrets("code=qbi_abc-123-");
    expect(qbiOut).toBe("code=[REDACTED:qbi]");
    expect(qbiOut).not.toContain("abc-123");
    expect(qbiOut).not.toMatch(/-\s*$/);
  });

  it("leaves non-secret text untouched", () => {
    const text = "Workspace acme is ready at https://api.example.test";
    expect(redactSecrets(text)).toBe(text);
  });
});

describe("redactDeep", () => {
  it("masks nested secret keys and inline secret patterns", () => {
    const payload = {
      ok: true,
      hasSecret: true,
      tokenSource: "flag",
      token: "raw-token-value",
      secret: "top-secret",
      apiKey: "sk-1234567890abcdef",
      password: "hunter2",
      authorization: "Bearer my-live-token-999",
      nested: {
        widgetSecret: "wgt_live_secret_value",
        installCode: "qbi_code_999",
        note: "Header was Bearer another_secret_token and key sk-ant-abcdefghij",
        items: [{ api_key: "secret-key-1" }, "wgt_inline_secret"],
      },
    };

    const safe = redactDeep(payload);
    const serialized = JSON.stringify(safe);

    expect(safe.ok).toBe(true);
    expect(safe.hasSecret).toBe(true);
    expect(safe.tokenSource).toBe("flag");
    expect(safe.token).toBe("[REDACTED]");
    expect(safe.secret).toBe("[REDACTED]");
    expect(safe.apiKey).toBe("[REDACTED]");
    expect(safe.password).toBe("[REDACTED]");
    expect(safe.authorization).toBe("[REDACTED]");
    expect(safe.nested.widgetSecret).toBe("[REDACTED]");
    expect(safe.nested.installCode).toBe("[REDACTED]");
    expect(safe.nested.items[0]).toEqual({ api_key: "[REDACTED]" });
    expect(safe.nested.items[1]).toBe("[REDACTED:wgt]");

    expect(serialized).not.toContain("raw-token-value");
    expect(serialized).not.toContain("top-secret");
    expect(serialized).not.toContain("hunter2");
    expect(serialized).not.toContain("my-live-token-999");
    expect(serialized).not.toContain("wgt_live_secret_value");
    expect(serialized).not.toContain("qbi_code_999");
    expect(serialized).not.toContain("another_secret_token");
    expect(serialized).not.toContain("sk-ant-abcdefghij");
    expect(serialized).not.toContain("wgt_inline_secret");
  });
});
