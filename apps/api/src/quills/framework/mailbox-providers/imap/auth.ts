import { ImapFlow } from "imapflow";
import type { MailboxProviderConfig } from "../../../../database/quills/types";
import { createDestinationLookup } from "../../../../import/destination-lookup";
import { assertPublicDestination } from "../../../../utils/assert-public-destination";
import {
  type MailboxAdapterContext,
  type MailboxImapCredentials,
  MailboxProviderError,
} from "../types";

const ALLOWED_IMAP_PORTS = new Set([993, 143]);
const ALLOWED_SMTP_PORTS = new Set([465, 587, 2525]);

export interface ImapFolderInfo {
  path: string;
  specialUse?: string;
}

export interface ImapFolderStatus {
  uidValidity: bigint;
  uidNext: number;
  highestModseq?: bigint;
}

export interface ImapFetchedMessage {
  uid: number;
  flags: Set<string>;
  rawBytes: Uint8Array;
  oversize?: boolean;
}

export interface ImapFlagSnapshot {
  uid: number;
  flags: Set<string>;
}

export interface ImapSession {
  list(): Promise<ImapFolderInfo[]>;
  selectFolder(path: string): Promise<ImapFolderStatus>;
  fetchRange(
    path: string,
    range: string,
    maxMessages?: number,
  ): Promise<ImapFetchedMessage[]>;
  fetchFlags?(
    path: string,
    range: string,
    changedSince?: bigint,
  ): Promise<ImapFlagSnapshot[]>;
  searchSince?(path: string, since: Date): Promise<number[]>;
  searchUidRange?(path: string, range: string): Promise<number[]>;
  moveMessage(fromPath: string, uid: number, toPath: string): Promise<void>;
  setFlags(
    path: string,
    uid: number,
    flags: string[],
    mode: "add" | "remove",
  ): Promise<void>;
  append(path: string, rawBytes: Uint8Array, flags: string[]): Promise<number>;
  close(): Promise<void>;
}

export type ImapSessionFactory = (
  ctx: MailboxAdapterContext,
) => Promise<ImapSession>;

let testImapFactory: ImapSessionFactory | null = null;

/** Test-only hook for injecting a fake RFC 3501 IMAP protocol server. */
export function setImapSessionFactoryForTest(
  factory: ImapSessionFactory | null,
): void {
  testImapFactory = factory;
}

const SAFE_MAIL_HOST_RE = /^[a-z0-9._:-]+$/i;
const MAX_IMAP_RAW_BYTES = 25 * 1024 * 1024;

export async function validateMailHost(
  host: string | undefined,
  port: number | undefined,
  kind: "imap" | "smtp",
): Promise<{ host: string; port: number }> {
  const trimmed = (host ?? "").trim();
  const allowedPorts =
    kind === "imap" ? ALLOWED_IMAP_PORTS : ALLOWED_SMTP_PORTS;
  const resolvedPort = port ?? (kind === "imap" ? 993 : 587);
  if (
    !trimmed ||
    !SAFE_MAIL_HOST_RE.test(trimmed) ||
    !allowedPorts.has(resolvedPort)
  ) {
    throw new MailboxProviderError(
      `Invalid ${kind.toUpperCase()} host or port`,
      { code: "ssrf_blocked", recoverable: false },
    );
  }
  const allowPrivate = process.env.KANEO_ALLOW_PRIVATE_MAIL_HOSTS === "true";
  if (!allowPrivate) {
    try {
      await assertPublicDestination(
        `https://${trimmed}:${resolvedPort}`,
        "Mail server",
      );
    } catch {
      throw new MailboxProviderError(
        `${kind.toUpperCase()} host blocked by SSRF policy`,
        { code: "ssrf_blocked", recoverable: false },
      );
    }
  }
  return { host: trimmed, port: resolvedPort };
}

export function mailSocketLookup() {
  if (process.env.KANEO_ALLOW_PRIVATE_MAIL_HOSTS === "true") return undefined;
  return createDestinationLookup();
}

async function resolvePinnedMailIp(host: string): Promise<string> {
  const lookup = mailSocketLookup();
  if (!lookup) return host;
  return new Promise<string>((resolve, reject) => {
    lookup(host, {}, (err, address) => {
      if (err || !address) {
        reject(
          new MailboxProviderError("IMAP host blocked by SSRF policy", {
            code: "ssrf_blocked",
            recoverable: false,
          }),
        );
      } else {
        resolve(
          typeof address === "string" ? address : (address[0]?.address ?? host),
        );
      }
    });
  });
}

export async function openImapSession(
  ctx: MailboxAdapterContext,
): Promise<ImapSession> {
  if (testImapFactory) return testImapFactory(ctx);
  const creds = ctx.credentials as MailboxImapCredentials;
  const cfg: MailboxProviderConfig = ctx.providerConfig;
  const { host, port } = await validateMailHost(
    cfg.imapHost,
    cfg.imapPort,
    "imap",
  );
  const pinnedIp = await resolvePinnedMailIp(host);
  const secure = cfg.imapTls ?? port === 993;
  const client = new ImapFlow({
    host: pinnedIp,
    port,
    secure,
    auth: { user: creds.username, pass: creds.password },
    logger: false,
    tls: { servername: host, rejectUnauthorized: true },
  });
  await client.connect();
  return wrapImapFlowClient(client);
}

async function withMailboxLock<T>(
  client: ImapFlow,
  path: string,
  fn: () => Promise<T>,
): Promise<T> {
  const lock = await client.getMailboxLock(path);
  try {
    return await fn();
  } finally {
    lock.release();
  }
}

async function fetchImapRange(
  client: ImapFlow,
  path: string,
  range: string,
  maxMessages = 25,
): Promise<ImapFetchedMessage[]> {
  return withMailboxLock(client, path, async () => {
    const rawUids = await client.search({ uid: range }, { uid: true });
    const sortedUids = (Array.isArray(rawUids) ? rawUids : [])
      .sort((a, b) => a - b)
      .slice(0, maxMessages);
    if (sortedUids.length === 0) return [];
    const uidSet = sortedUids.join(",");
    const allowedUids: number[] = [];
    const out: ImapFetchedMessage[] = [];
    for await (const meta of client.fetch(
      uidSet,
      { uid: true, size: true },
      { uid: true },
    )) {
      if ((meta.size ?? 0) <= MAX_IMAP_RAW_BYTES) {
        allowedUids.push(meta.uid);
      } else {
        out.push({
          uid: meta.uid,
          flags: new Set(),
          rawBytes: new Uint8Array(0),
          oversize: true,
        });
      }
    }
    if (allowedUids.length === 0) return out;
    for await (const msg of client.fetch(
      allowedUids.join(","),
      { uid: true, flags: true, source: true },
      { uid: true },
    )) {
      if (!msg.source) continue;
      out.push({
        uid: msg.uid,
        flags: new Set(msg.flags ?? []),
        rawBytes: new Uint8Array(msg.source),
      });
    }
    return out;
  });
}

async function readImapFolderStatus(
  client: ImapFlow,
  path: string,
): Promise<ImapFolderStatus> {
  return withMailboxLock(client, path, async () => {
    const box = client.mailbox;
    const info = box && typeof box === "object" ? box : null;
    return {
      uidValidity: BigInt(info?.uidValidity ?? 0),
      uidNext: Number(info?.uidNext ?? 1),
      highestModseq: info?.highestModseq
        ? BigInt(info.highestModseq)
        : undefined,
    };
  });
}

async function fetchImapFlags(
  client: ImapFlow,
  path: string,
  range: string,
  changedSince?: bigint,
): Promise<ImapFlagSnapshot[]> {
  return withMailboxLock(client, path, async () => {
    const out: ImapFlagSnapshot[] = [];
    for await (const msg of client.fetch(
      range,
      { uid: true, flags: true },
      { uid: true, ...(changedSince ? { changedSince } : {}) },
    )) {
      out.push({ uid: msg.uid, flags: new Set(msg.flags ?? []) });
    }
    return out;
  });
}

function wrapImapFlowClient(client: ImapFlow): ImapSession {
  return {
    async list() {
      const boxes = await client.list();
      return boxes.map((b) => ({ path: b.path, specialUse: b.specialUse }));
    },
    selectFolder: (path) => readImapFolderStatus(client, path),
    fetchRange: (path, range, maxMessages) =>
      fetchImapRange(client, path, range, maxMessages),
    fetchFlags: (path, range, changedSince) =>
      fetchImapFlags(client, path, range, changedSince),
    searchSince: (path, since) =>
      withMailboxLock(client, path, async () => {
        const uids = await client.search({ since }, { uid: true });
        return Array.isArray(uids) ? uids.sort((a, b) => a - b) : [];
      }),
    searchUidRange: (path, range) =>
      withMailboxLock(client, path, async () => {
        const uids = await client.search({ uid: range }, { uid: true });
        return Array.isArray(uids) ? uids.sort((a, b) => a - b) : [];
      }),
    moveMessage: (fromPath, uid, toPath) =>
      // Always use UID MOVE (never blanket EXPUNGE — #301).
      withMailboxLock(client, fromPath, async () => {
        await client.messageMove(String(uid), toPath, { uid: true });
      }),
    setFlags: (path, uid, flags, mode) =>
      withMailboxLock(client, path, async () => {
        if (mode === "add") {
          await client.messageFlagsAdd(String(uid), flags, { uid: true });
        } else {
          await client.messageFlagsRemove(String(uid), flags, { uid: true });
        }
      }),
    async append(path, rawBytes, flags) {
      const res = await client.append(path, Buffer.from(rawBytes), flags);
      return Number(
        res && typeof res === "object" && "uid" in res ? (res.uid ?? 0) : 0,
      );
    },
    async close() {
      await client.logout().catch(() => {});
    },
  };
}
