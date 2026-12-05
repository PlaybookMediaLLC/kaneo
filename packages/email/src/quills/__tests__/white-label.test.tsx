import { brandText } from "@kaneo/branding";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  type ContactEmail,
  type EmailLogSinkEntry,
  sendChangelogPublishedEmail,
  sendConversationAutoAckEmail,
  sendConversationClosedEmail,
  sendConversationMessageEmail,
  sendMagicLinkEmail,
  sendNewCommentEmail,
  sendNewSignInEmail,
  sendPasswordResetEmail,
  sendRecoveryCodeUsedEmail,
  sendSendingDomainAttentionEmail,
  sendSignupNotAllowedEmail,
  sendStatusChangeEmail,
  sendVerifyAddressEmail,
  sendWelcomeEmail,
  setEmailLogSink,
  setEmailPoweredByResolver,
} from "../index";
import { sealedTo, sendingAs } from "./brands";

const contactTo = (address: string): ContactEmail => address as ContactEmail;

const resendSend = vi.hoisted(() => vi.fn());

vi.mock("resend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("resend")>();
  return {
    ...actual,
    Resend: class {
      emails = { send: resendSend };
    },
  };
});

const ENV_KEYS = [
  "EMAIL_SES_ACCESS_KEY_ID",
  "EMAIL_SES_SECRET_ACCESS_KEY",
  "EMAIL_SMTP_HOST",
  "EMAIL_RESEND_API_KEY",
  "RESEND_API_KEY",
  "EMAIL_INBOUND_PROVIDER",
  "EMAIL_FROM",
] as const;

const saved: Record<string, string | undefined> = {};

function assertWhiteLabelClean(payload: {
  subject: string;
  html: string;
  text?: string;
}) {
  const combined = `${payload.subject}\n${payload.html}\n${payload.text ?? ""}`;
  expect(combined).not.toMatch(/quills/i);
  expect(combined).not.toMatch(/kaneo/i);
  expect(combined).not.toMatch(/quackback/i);
  expect(combined).not.toMatch(/powered by/i);
  expect(combined).not.toContain("mark.png");
}

function lastPayload(): {
  from: string;
  subject: string;
  html: string;
  text?: string;
} {
  const call = resendSend.mock.calls.at(-1);
  if (!call) throw new Error("Expected Resend send to be called");
  return call[0];
}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  process.env.EMAIL_RESEND_API_KEY = "re_test_key";
  process.env.EMAIL_FROM = "Acme <noreply@acme.test>";
  // Keep global resolver true to prove per-send showPoweredBy: false overrides it.
  setEmailPoweredByResolver(async () => true);
  setEmailLogSink(null);
  resendSend.mockReset();
  resendSend.mockResolvedValue({
    data: { id: "resend-id-1" },
    error: null,
    headers: null,
  });
});

afterEach(() => {
  setEmailLogSink(null);
  setEmailPoweredByResolver(async () => true);
  for (const key of ENV_KEYS) {
    if (saved[key] !== undefined) process.env[key] = saved[key];
    else delete process.env[key];
  }
});

const WHITE_LABEL_SENDS: ReadonlyArray<
  readonly [string, () => Promise<unknown>]
> = [
  [
    "status-change",
    () =>
      sendStatusChangeEmail({
        to: "reader@example.test",
        postTitle: "Dark mode",
        postUrl: "https://acme.test/posts/1",
        previousStatus: "open",
        newStatus: "planned",
        workspaceName: "Acme",
        unsubscribeUrl: "https://acme.test/unsub",
        showPoweredBy: false,
      }),
  ],
  [
    "new-comment",
    () =>
      sendNewCommentEmail({
        to: "reader@example.test",
        postTitle: "Dark mode",
        postUrl: "https://acme.test/posts/1",
        commenterName: "Sam",
        commentPreview: "Looking forward to this",
        isTeamMember: true,
        workspaceName: "Acme",
        unsubscribeUrl: "https://acme.test/unsub",
        showPoweredBy: false,
      }),
  ],
  [
    "changelog-published",
    () =>
      sendChangelogPublishedEmail({
        to: "reader@example.test",
        changelogTitle: "Spring update",
        changelogUrl: "https://acme.test/changelog/1",
        contentPreview: "Faster exports",
        workspaceName: "Acme",
        unsubscribeUrl: "https://acme.test/unsub",
        showPoweredBy: false,
      }),
  ],
  [
    "verify-address",
    () =>
      sendVerifyAddressEmail({
        to: "reader@example.test",
        code: "654321",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "magic-link",
    () =>
      sendMagicLinkEmail({
        to: sealedTo("reader@example.test"),
        signInUrl: "https://acme.test/sign-in?t=1",
        code: "123456",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "password-reset",
    () =>
      sendPasswordResetEmail({
        to: sealedTo("reader@example.test"),
        resetLink: "https://acme.test/reset?t=1",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "signup-not-allowed",
    () =>
      sendSignupNotAllowedEmail({
        to: contactTo("reader@example.test"),
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "new-sign-in",
    () =>
      sendNewSignInEmail({
        to: sealedTo("reader@example.test"),
        workspaceName: "Acme",
        occurredAt: "2026-10-01 10:00 UTC",
        showPoweredBy: false,
      }),
  ],
  [
    "recovery-code-used",
    () =>
      sendRecoveryCodeUsedEmail({
        to: sealedTo("reader@example.test"),
        workspaceName: "Acme",
        occurredAt: "2026-10-01 10:00 UTC",
        showPoweredBy: false,
      }),
  ],
  [
    "sending-domain-attention",
    () =>
      sendSendingDomainAttentionEmail({
        to: sealedTo("admin@acme.test"),
        domain: "mail.acme.test",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "conversation-reply",
    () =>
      sendConversationMessageEmail({
        to: "visitor@example.test",
        direction: "agent_reply",
        senderName: "Alex",
        messagePreview: "We fixed that for you.",
        workspaceName: "Acme",
        channel: "email",
        showPoweredBy: false,
      }),
  ],
  [
    "conversation-closed",
    () =>
      sendConversationClosedEmail({
        to: "visitor@example.test",
        workspaceName: "Acme",
        variant: "closed",
        showPoweredBy: false,
      }),
  ],
  [
    "conversation-auto-ack",
    () =>
      sendConversationAutoAckEmail({
        to: "visitor@example.test",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
  ],
  [
    "welcome",
    () =>
      sendWelcomeEmail({
        to: "owner@acme.test",
        name: "Maya",
        workspaceName: "Acme",
        dashboardUrl: "https://acme.test/dashboard",
        showPoweredBy: false,
      }),
  ],
];

describe("white-label email rendering (showPoweredBy: false)", () => {
  it("strips all product names, Powered by, and mark.png across notification, verification, reply, closed, and welcome emails", async () => {
    for (const [label, run] of WHITE_LABEL_SENDS) {
      await run();
      const payload = lastPayload();
      expect(payload.html, `${label} should render HTML`).toContain("<html");
      assertWhiteLabelClean(payload);
      expect(payload.html, `${label} should retain workspace name`).toContain(
        "Acme",
      );
    }
  });

  it("renders a custom logoUrl when provided with showPoweredBy: false without leaking mark.png", async () => {
    const customLogo = "https://cdn.acme.test/logo.png";
    await sendConversationClosedEmail({
      to: "visitor@example.test",
      workspaceName: "Acme",
      variant: "closed",
      logoUrl: customLogo,
      showPoweredBy: false,
    });
    const payload = lastPayload();
    expect(payload.html).toContain(customLogo);
    assertWhiteLabelClean(payload);
  });

  it("shows Powered by footer using configured brand when showPoweredBy is true", async () => {
    await sendWelcomeEmail({
      to: "owner@acme.test",
      name: "Maya",
      workspaceName: "Acme",
      dashboardUrl: "https://acme.test/dashboard",
      showPoweredBy: true,
    });
    const payload = lastPayload();
    expect(payload.html).toContain(brandText("Powered by Kaneo"));
    expect(payload.html).toContain(brandText("https://kaneo.app"));
    expect(payload.html).not.toContain("https://quills.io");
    expect(payload.html).not.toMatch(/quackback/i);
  });
});

describe("custom sending identity (from) override and error log sanitization", () => {
  it("overrides EMAIL_FROM when from is passed and falls back to EMAIL_FROM when omitted", async () => {
    await sendStatusChangeEmail({
      to: "reader@example.test",
      postTitle: "Dark mode",
      postUrl: "https://acme.test/posts/1",
      previousStatus: "open",
      newStatus: "complete",
      workspaceName: "Acme",
      unsubscribeUrl: "https://acme.test/unsub",
      from: sendingAs("updates@acme.test"),
      fromDisplayName: "Acme Product",
      showPoweredBy: false,
    });
    expect(lastPayload().from).toBe("Acme Product <updates@acme.test>");

    await sendStatusChangeEmail({
      to: "reader@example.test",
      postTitle: "Dark mode",
      postUrl: "https://acme.test/posts/1",
      previousStatus: "open",
      newStatus: "complete",
      workspaceName: "Acme",
      unsubscribeUrl: "https://acme.test/unsub",
      showPoweredBy: false,
    });
    expect(lastPayload().from).toBe("Acme <noreply@acme.test>");
  });

  it("sanitizes credentials before writing failed Resend errors to the outbound log sink", async () => {
    const logged: EmailLogSinkEntry[] = [];
    setEmailLogSink((entry) => {
      logged.push(entry);
    });
    resendSend.mockRejectedValueOnce(
      new Error("401 Authorization: Bearer re_secret_9876543210 failed"),
    );

    await expect(
      sendVerifyAddressEmail({
        to: "reader@example.test",
        code: "123456",
        workspaceName: "Acme",
        showPoweredBy: false,
      }),
    ).rejects.toThrow();

    expect(logged).toHaveLength(1);
    expect(logged[0]?.status).toBe("failed");
    expect(logged[0]?.error).not.toContain("re_secret_9876543210");
    expect(logged[0]?.error).not.toContain("Bearer");
    expect(logged[0]?.error).toContain("[redacted]");
  });
});
