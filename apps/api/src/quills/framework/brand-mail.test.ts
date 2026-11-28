import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { sendBrandedTestEmail } from "./brand-mail";

const mail = vi.hoisted(() => ({
  getEmailFrom: vi.fn(),
  isEmailConfigured: vi.fn(),
  sendRawEmail: vi.fn(),
}));
vi.mock("@kaneo/email/quills", () => ({
  ...mail,
  renderBrandedEmail: vi.fn(),
}));
const input = {
  to: "customer@example.test",
  rendered: { subject: "Preview", html: "<p>Preview</p>", text: "Preview" },
};

beforeEach(() => {
  vi.resetAllMocks();
  mail.isEmailConfigured.mockReturnValue(true);
  mail.getEmailFrom.mockReturnValue("support@example.test");
  mail.sendRawEmail.mockResolvedValue({ sent: true });
});

describe("branded test email sender", () => {
  it("returns no_provider before resolving a sender when mail is disabled", async () => {
    mail.isEmailConfigured.mockReturnValue(false);
    expect(await sendBrandedTestEmail(input)).toEqual({
      sent: false,
      reason: "no_provider",
    });
    expect(mail.getEmailFrom).not.toHaveBeenCalled();
    expect(mail.sendRawEmail).not.toHaveBeenCalled();
  });
  it("passes the configured sender explicitly to the raw email boundary", async () => {
    await sendBrandedTestEmail({ ...input, fromEmail: "  " });
    expect(mail.sendRawEmail).toHaveBeenCalledWith({
      from: "support@example.test",
      to: input.to,
      ...input.rendered,
    });
  });
  it("uses the explicit brand sender when supplied", async () => {
    await sendBrandedTestEmail({
      ...input,
      fromEmail: " brand@example.test ",
      fromDisplayName: " Brand ",
      replyTo: "reply@example.test",
    });
    expect(mail.sendRawEmail).toHaveBeenCalledWith({
      from: "brand@example.test",
      fromDisplayName: "Brand",
      replyTo: "reply@example.test",
      to: input.to,
      ...input.rendered,
    });
    expect(mail.getEmailFrom).not.toHaveBeenCalled();
  });
  it("does not invent an identity when sender configuration is missing", async () => {
    mail.getEmailFrom.mockImplementation(() => {
      throw new Error("Email sender is missing");
    });
    await expect(sendBrandedTestEmail(input)).rejects.toThrow(
      "Email sender is missing",
    );
    expect(mail.sendRawEmail).not.toHaveBeenCalled();
  });
});
