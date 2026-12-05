import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { SendingDomainDnsRecord } from "../../database/quills/schema/channel-accounts";
import { teams } from "../../database/quills/schema/teams";
import type { Database } from "../framework/define-route";

const BLOCKED_FREEMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "ymail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "zoho.com",
  "gmx.com",
  "mail.com",
]);

const DOMAIN_RE =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const BLOCKED_DOMAIN_TLDS = [
  ".localhost",
  ".local",
  ".internal",
  ".arpa",
  ".invalid",
];
const SELECTOR_RE = /^[a-z0-9](?:[a-z0-9_-]{0,61}[a-z0-9])?$/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const SAFE_HOST_CHARS_RE = /^[a-z0-9.:\-[\]]+$/;
const OWNERSHIP_PREFIX = "_quills-mail";

function randomHex16(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Build the initial per-row ownership TXT and optional DNS-only SPF/DKIM records. */
export function buildInitialSendingDomainRecords(
  domain: string,
  dkimSelector?: string | null,
  existingOwnership?: SendingDomainDnsRecord | null,
): SendingDomainDnsRecord[] {
  const ownershipRecord: SendingDomainDnsRecord = existingOwnership ?? {
    type: "TXT",
    host: `${OWNERSHIP_PREFIX}.${domain}`,
    value: `quills-mail-verify=${randomHex16()}`,
    purpose: "ownership",
  };
  const records: SendingDomainDnsRecord[] = [
    ownershipRecord,
    {
      type: "TXT",
      host: domain,
      value: "v=spf1",
      purpose: "mail-from",
    },
  ];
  if (dkimSelector) {
    records.push({
      type: "TXT",
      host: `${dkimSelector}._domainkey.${domain}`,
      value: "v=DKIM1",
      purpose: "dkim",
    });
  }
  return records;
}

function platformEmailFromDomain(): string | null {
  const raw = process.env.EMAIL_FROM ?? process.env.SMTP_FROM ?? "";
  const match = raw.match(/@([A-Za-z0-9.-]+)/);
  return match?.[1]?.trim().toLowerCase().replace(/\.+$/, "") ?? null;
}

/** Normalize and validate a custom sending domain; rejects freemail, internal TLDs, IP literals, and platform EMAIL_FROM domains. */
export function normalizeSendingDomain(raw: string): string {
  const domain = raw.trim().toLowerCase().replace(/\.+$/, "");
  if (
    domain.length > 253 ||
    !DOMAIN_RE.test(domain) ||
    BLOCKED_DOMAIN_TLDS.some((tld) => domain.endsWith(tld))
  ) {
    throw new HTTPException(400, {
      message: "Enter a valid sending domain such as mail.example.com.",
    });
  }
  if (BLOCKED_FREEMAIL_DOMAINS.has(domain)) {
    throw new HTTPException(400, {
      message: `Public webmail domain "${domain}" cannot be verified as a custom sending domain.`,
    });
  }
  const platformDomain = platformEmailFromDomain();
  if (platformDomain && domain === platformDomain) {
    throw new HTTPException(400, {
      message:
        "The platform default sending domain cannot be claimed by a workspace.",
    });
  }
  return domain;
}

/** Validate an optional DKIM selector label for DNS-only / SMTP verification. */
export function normalizeDkimSelector(
  raw: string | null | undefined,
): string | null {
  if (raw == null) return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  if (!SELECTOR_RE.test(cleaned)) {
    throw new HTTPException(400, {
      message:
        "DKIM selector must use letters, digits, hyphens, or underscores (1–63 characters).",
    });
  }
  return cleaned;
}

const PRIVATE_IPV4_PREFIXES: ReadonlyArray<[number, number, number]> = [
  [0, 0, 255],
  [10, 0, 255],
  [100, 64, 127],
  [127, 0, 255],
  [169, 254, 254],
  [172, 16, 31],
  [192, 168, 168],
  [224, 0, 255],
  [240, 0, 255],
];

function isIpv4Literal(host: string): boolean {
  if (!IPV4_RE.test(host)) return false;
  return host.split(".").every((part) => Number(part) <= 255);
}

export function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
  const [a, b] = parts;
  if (a! >= 224) return true;
  return PRIVATE_IPV4_PREFIXES.some(
    ([first, lo, hi]) => a === first && b! >= lo && b! <= hi,
  );
}

export function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("ff")) return true;
  if (/^fe[89ab]/.test(lower)) return true;
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7);
    if (isIpv4Literal(mapped)) return isPrivateIpv4(mapped);
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped);
    if (hexMatch) {
      const hi = Number.parseInt(hexMatch[1]!, 16);
      const lo = Number.parseInt(hexMatch[2]!, 16);
      return isPrivateIpv4(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`);
    }
    return true;
  }
  return false;
}

function canonicalizeHost(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || !SAFE_HOST_CHARS_RE.test(trimmed)) {
    throw new HTTPException(400, {
      message: "SMTP host must be a public hostname or IP address.",
    });
  }
  const bracketed =
    trimmed.includes(":") && !trimmed.startsWith("[")
      ? `[${trimmed}]`
      : trimmed;
  try {
    return new URL(`http://${bracketed}`).hostname.replace(/^\[|\]$/g, "");
  } catch {
    throw new HTTPException(400, {
      message: "SMTP host must be a public hostname or IP address.",
    });
  }
}

/** Reject loopback, link-local, RFC1918, cloud metadata, CRLF, and local hostnames for SMTP overrides. */
export function assertPublicSmtpHost(rawHost: string): string {
  const host = canonicalizeHost(rawHost);
  if (
    !host ||
    host === "localhost" ||
    BLOCKED_DOMAIN_TLDS.some((tld) => host.endsWith(tld))
  ) {
    throw new HTTPException(400, {
      message: "SMTP host must be a public hostname or IP address.",
    });
  }
  if (isIpv4Literal(host)) {
    if (isPrivateIpv4(host)) {
      throw new HTTPException(400, {
        message:
          "SMTP host cannot target private, loopback, or metadata IP ranges.",
      });
    }
    return host;
  }
  if (host.includes(":")) {
    if (isPrivateIpv6(host)) {
      throw new HTTPException(400, {
        message:
          "SMTP host cannot target private, loopback, or link-local IPv6 ranges.",
      });
    }
    return host;
  }
  if (!DOMAIN_RE.test(host)) {
    throw new HTTPException(400, {
      message: "SMTP host must be a public hostname or IP address.",
    });
  }
  return host;
}

/** Return the workspace's default team, lazily creating one if the workspace has none yet. */
export async function ensureDefaultTeam(db: Database) {
  const [existing] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.isDefault, true), isNull(teams.deletedAt)))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(teams)
    .values({ name: "General", isDefault: true })
    .onConflictDoNothing()
    .returning({ id: teams.id });
  if (created) return created.id;

  const [retried] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.isDefault, true), isNull(teams.deletedAt)))
    .limit(1);
  if (!retried) {
    throw new HTTPException(409, {
      message: "No default team is configured for email.",
    });
  }
  return retried.id;
}
