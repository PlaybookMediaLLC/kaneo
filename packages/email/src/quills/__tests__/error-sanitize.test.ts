import { describe, expect, it } from "vite-plus/test";
import { safeEmailErrorDetail } from "../error-sanitize";

describe("safeEmailErrorDetail", () => {
  it("strips Authorization Bearer and Basic headers and standalone tokens", () => {
    const bearerErr = new Error(
      "HTTP 401 Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig rejected",
    );
    const bearerDetail = safeEmailErrorDetail(bearerErr);
    expect(bearerDetail).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(bearerDetail).not.toContain("Bearer");
    expect(bearerDetail).toContain("[redacted]");

    const basicErr = new Error(
      "Proxy-Authorization: Basic dXNlcjpzZWNyZXQ= failed",
    );
    const basicDetail = safeEmailErrorDetail(basicErr);
    expect(basicDetail).not.toContain("dXNlcjpzZWNyZXQ=");
    expect(basicDetail).toContain("[redacted]");

    const standaloneBearer = safeEmailErrorDetail(
      new Error("rejected token Bearer sk_live_abc123456789"),
    );
    expect(standaloneBearer).not.toContain("sk_live_abc123456789");
    expect(standaloneBearer).toContain("[redacted]");
  });

  it("strips SMTP AUTH strings, URL credentials, API keys, and key=value secrets", () => {
    const smtpAuth = safeEmailErrorDetail(
      new Error("535 AUTH PLAIN dXNlcjpwYXNz failed after AUTH LOGIN c2VjcmV0"),
    );
    expect(smtpAuth).not.toContain("dXNlcjpwYXNz");
    expect(smtpAuth).not.toContain("c2VjcmV0");
    expect(smtpAuth).toContain("AUTH PLAIN [redacted]");
    expect(smtpAuth).toContain("AUTH LOGIN [redacted]");

    const urlCreds = safeEmailErrorDetail(
      new Error(
        "connect smtps://mailer:superSecret99@smtp.acme.test:465 failed",
      ),
    );
    expect(urlCreds).not.toContain("superSecret99");
    expect(urlCreds).toContain("smtps://[redacted]@smtp.acme.test:465");

    const kvAndKeys = safeEmailErrorDetail(
      new Error(
        'Invalid re_live_1234567890abcdef AKIAIOSFODNN7EXAMPLE password="my secret" api_key=tok_999',
      ),
    );
    expect(kvAndKeys).not.toContain("re_live_1234567890abcdef");
    expect(kvAndKeys).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(kvAndKeys).not.toContain("my secret");
    expect(kvAndKeys).not.toContain("tok_999");
  });

  it("ignores attached SDK properties and preserves safe prose", () => {
    const sdkError = Object.assign(
      new Error("basic validation error on sender"),
      {
        config: { headers: { Authorization: "Bearer secret_header_token" } },
        response: { body: "password=should_not_appear" },
      },
    );
    const detail = safeEmailErrorDetail(sdkError);
    expect(detail).toBe("basic validation error on sender");
    expect(detail).not.toContain("secret_header_token");
    expect(detail).not.toContain("should_not_appear");
  });

  it("returns a safe fallback for non-Error values and collapses newlines", () => {
    expect(
      safeEmailErrorDetail({ headers: { Authorization: "Bearer nope" } }),
    ).toBe("send failed");
    expect(safeEmailErrorDetail(null)).toBe("send failed");
    expect(safeEmailErrorDetail(new Error("line 1\r\nline 2\tline 3"))).toBe(
      "line 1 line 2 line 3",
    );
  });
});
