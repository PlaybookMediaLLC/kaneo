import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { HTTPException } from "hono/http-exception";
import { resolveFileSecret } from "../../utils/file-secret";

const PREFIX = "enc:v2:";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const HKDF_SALT = Buffer.from("quills:mailbox:credentials:v2", "utf8");
const HKDF_INFO = Buffer.from("aes-256-gcm", "utf8");

export interface MailboxCryptoScope {
  workspaceId: string;
  mailboxId: string;
}

interface DerivedKey {
  kid: string;
  key: Buffer;
}

function deriveKey(rawSecret: string): DerivedKey {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(rawSecret, "utf8"),
      HKDF_SALT,
      HKDF_INFO,
      KEY_BYTES,
    ),
  );
  const kid = createHash("sha256").update(key).digest("hex").slice(0, 8);
  return { kid, key };
}

function activeKey(): DerivedKey {
  const primary = resolveFileSecret(
    "MAILBOX_CREDENTIAL_ENCRYPTION_KEY",
  )?.trim();
  if (!primary) {
    throw new HTTPException(409, {
      message:
        "Set MAILBOX_CREDENTIAL_ENCRYPTION_KEY to connect or sync a mailbox.",
    });
  }
  return deriveKey(primary);
}

function allDecryptKeys(): DerivedKey[] {
  const keys: DerivedKey[] = [];
  const primary = resolveFileSecret(
    "MAILBOX_CREDENTIAL_ENCRYPTION_KEY",
  )?.trim();
  if (primary) keys.push(deriveKey(primary));
  const previous =
    resolveFileSecret("MAILBOX_CREDENTIAL_ENCRYPTION_KEY_PREVIOUS")?.trim() ??
    "";
  for (const part of previous.split(",")) {
    const trimmed = part.trim();
    if (trimmed) keys.push(deriveKey(trimmed));
  }
  return keys;
}

function aadFor(scope: MailboxCryptoScope): Buffer {
  return Buffer.from(
    `quills:mailbox:v2:${scope.workspaceId}:${scope.mailboxId}`,
    "utf8",
  );
}

/** True when `MAILBOX_CREDENTIAL_ENCRYPTION_KEY` is configured. */
export function hasMailboxEncryptionKey(): boolean {
  return Boolean(
    resolveFileSecret("MAILBOX_CREDENTIAL_ENCRYPTION_KEY")?.trim(),
  );
}

/**
 * Encrypts mailbox credentials with HKDF-SHA256 + AES-256-GCM bound via AAD to
 * `(workspaceId, mailboxId)` (`enc:v2:<kid>:<iv>.<tag>.<ct>`).
 */
export function sealMailboxCredentials<T extends object>(
  scope: MailboxCryptoScope,
  credentials: T,
): string {
  const { kid, key } = activeKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(aadFor(scope));
  const plaintext = Buffer.from(JSON.stringify(credentials), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${kid}:${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function tryDecryptWithKey(
  key: Buffer,
  aad: Buffer,
  iv: Buffer,
  tag: Buffer,
  ciphertext: Buffer,
): Record<string, unknown> | null {
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    const parsed: unknown = JSON.parse(decrypted.toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Decrypts mailbox credentials bound to `(workspaceId, mailboxId)`. Fails closed
 * (returns `null`) on tampered ciphertext, wrong AAD scope, or unknown key.
 * Also reports `needsReencrypt` when decrypted using a `*_PREVIOUS` key.
 */
export function openMailboxCredentials<
  T extends object = Record<string, unknown>,
>(
  scope: MailboxCryptoScope,
  sealed: string | null | undefined,
): { credentials: T; needsReencrypt: boolean } | null {
  if (!sealed || !sealed.startsWith(PREFIX)) return null;
  const rest = sealed.slice(PREFIX.length);
  const sep = rest.indexOf(":");
  if (sep <= 0) return null;
  const kid = rest.slice(0, sep);
  const parts = rest.slice(sep + 1).split(".");
  if (parts.length !== 3) return null;
  const iv = Buffer.from(parts[0]!, "base64url");
  const tag = Buffer.from(parts[1]!, "base64url");
  const ciphertext = Buffer.from(parts[2]!, "base64url");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return null;

  const keys = allDecryptKeys();
  const aad = aadFor(scope);
  const ordered = [
    ...keys.filter((k) => k.kid === kid),
    ...keys.filter((k) => k.kid !== kid),
  ];
  const primaryKid = keys[0]?.kid;
  for (const candidate of ordered) {
    const value = tryDecryptWithKey(candidate.key, aad, iv, tag, ciphertext);
    if (value) {
      return {
        credentials: value as T,
        needsReencrypt: candidate.kid !== primaryKid,
      };
    }
  }
  return null;
}
