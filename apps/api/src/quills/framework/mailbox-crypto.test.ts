import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  openMailboxCredentials,
  sealMailboxCredentials,
} from "./mailbox-crypto";

const ORIG_PRIMARY = process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY;
const ORIG_PREV = process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;

afterEach(() => {
  if (ORIG_PRIMARY === undefined)
    delete process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY;
  else process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY = ORIG_PRIMARY;
  if (ORIG_PREV === undefined)
    delete process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;
  else process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS = ORIG_PREV;
});

describe("mailbox-crypto", () => {
  const scope = { workspaceId: "ws_alpha", mailboxId: "mbx_01test" };

  it("seals and opens credentials bound to (workspaceId, mailboxId) AAD", () => {
    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY =
      "primary-secret-key-32bytes-long!!";
    delete process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS;

    const sealed = sealMailboxCredentials(scope, { refreshToken: "tok_123" });
    expect(sealed.startsWith("enc:v2:")).toBe(true);
    const opened = openMailboxCredentials<{ refreshToken: string }>(
      scope,
      sealed,
    );
    expect(opened).toEqual({
      credentials: { refreshToken: "tok_123" },
      needsReencrypt: false,
    });

    // Wrong workspaceId or mailboxId AAD fails closed
    expect(
      openMailboxCredentials(
        { workspaceId: "ws_beta", mailboxId: "mbx_01test" },
        sealed,
      ),
    ).toBeNull();
    expect(
      openMailboxCredentials(
        { workspaceId: "ws_alpha", mailboxId: "mbx_02other" },
        sealed,
      ),
    ).toBeNull();
  });

  it("rotates keys cleanly via MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS", () => {
    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY = "old-secret-key-v1";
    const sealed = sealMailboxCredentials(scope, { password: "imap-secret" });

    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY = "new-secret-key-v2";
    process.env.MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS =
      "older-v0, old-secret-key-v1";

    const opened = openMailboxCredentials<{ password: string }>(scope, sealed);
    expect(opened).toEqual({
      credentials: { password: "imap-secret" },
      needsReencrypt: true,
    });
  });
});
