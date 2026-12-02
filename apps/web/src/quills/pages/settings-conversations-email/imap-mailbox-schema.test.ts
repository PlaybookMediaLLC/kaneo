import { describe, expect, it } from "vite-plus/test";
import { buildImapSchema } from "./imap-mailbox-schema";

describe("buildImapSchema", () => {
  const schema = buildImapSchema((k) => k);

  it("rejects out-of-range IMAP/SMTP ports and invalid email addresses", () => {
    const res = schema.safeParse({
      accountKind: "private",
      emailAddress: "not-an-email",
      imapHost: "imap.acme.test",
      imapPort: 70000,
      smtpHost: "smtp.acme.test",
      smtpPort: 0,
      username: "ops@acme.test",
      password: "secret",
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const fields = res.error.issues.map((i) => i.path[0]);
      expect(fields).toContain("emailAddress");
      expect(fields).toContain("imapPort");
      expect(fields).toContain("smtpPort");
    }
  });

  it("accepts valid IMAP/SMTP credentials including STARTTLS port 587", () => {
    const res = schema.safeParse({
      accountKind: "shared",
      emailAddress: "support@acme.test",
      imapHost: "imap.acme.test",
      imapPort: 993,
      smtpHost: "smtp.acme.test",
      smtpPort: 587,
      username: "support@acme.test",
      password: "app-password",
    });
    expect(res.success).toBe(true);
  });
});
