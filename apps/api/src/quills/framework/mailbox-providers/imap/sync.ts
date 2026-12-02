import type {
  ImapFolderCursor,
  MailboxFolderRole,
} from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import type {
  MailboxAdapterContext,
  ProviderMessageEnvelope,
  ProviderSyncBatch,
} from "../types";
import { type ImapFolderInfo, type ImapSession, openImapSession } from "./auth";

const SPECIAL_USE_MAP: Record<string, MailboxFolderRole> = {
  "\\Inbox": "inbox",
  "\\Sent": "sent",
  "\\Archive": "archive",
  "\\All": "archive",
  "\\Junk": "spam",
  "\\Drafts": "drafts",
};

const NAME_FALLBACK_MAP: ReadonlyArray<{
  role: MailboxFolderRole;
  re: RegExp;
}> = [
  { role: "inbox", re: /^inbox$/i },
  { role: "sent", re: /^(sent|sent items|sent mail|\[gmail\]\/sent mail)$/i },
  { role: "archive", re: /^(archive|all mail|\[gmail\]\/all mail)$/i },
  { role: "spam", re: /^(junk|spam|junk e-?mail|\[gmail\]\/spam)$/i },
  { role: "drafts", re: /^(drafts|\[gmail\]\/drafts)$/i },
];

export function mapImapFolders(
  list: readonly ImapFolderInfo[],
  overrides?: Partial<Record<MailboxFolderRole, string>>,
): Partial<Record<MailboxFolderRole, string>> {
  const mapped: Partial<Record<MailboxFolderRole, string>> = {
    ...overrides,
  };
  for (const box of list) {
    const bySpecial = box.specialUse
      ? SPECIAL_USE_MAP[box.specialUse]
      : undefined;
    if (bySpecial && !mapped[bySpecial]) {
      mapped[bySpecial] = box.path;
      continue;
    }
    for (const entry of NAME_FALLBACK_MAP) {
      if (!mapped[entry.role] && entry.re.test(box.path)) {
        mapped[entry.role] = box.path;
      }
    }
  }
  if (!mapped.inbox) mapped.inbox = "INBOX";
  return mapped;
}

function buildImapCursor(args: {
  path: string;
  validityStr: string;
  lastUid: number;
  highestModseq?: bigint;
  prevModseq?: string;
}): ImapFolderCursor {
  return {
    providerFolderId: args.path,
    uidValidity: args.validityStr,
    lastUid: args.lastUid,
    highestModseq: args.highestModseq
      ? String(args.highestModseq)
      : args.prevModseq,
  };
}

function mapImapSlice(args: {
  path: string;
  validityStr: string;
  role: MailboxFolderRole;
  slice: ReadonlyArray<{
    uid: number;
    flags: ReadonlySet<string>;
    rawBytes: Uint8Array;
    oversize?: boolean;
  }>;
  lastUid: number;
}) {
  const envelopes: ProviderMessageEnvelope[] = [];
  const poison: Array<{ externalMessageId: string; errorCode: string }> = [];
  let maxSeenUid = args.lastUid;

  for (const msg of args.slice) {
    maxSeenUid = Math.max(maxSeenUid, msg.uid);
    const extId = `${args.path}:${args.validityStr}:${msg.uid}`;
    if (msg.oversize || msg.rawBytes.byteLength > MAX_RAW_EML_BYTES) {
      poison.push({ externalMessageId: extId, errorCode: "oversize" });
      continue;
    }
    envelopes.push({
      externalMessageId: extId,
      externalThreadId: null,
      folderRole: args.role,
      isRead: msg.flags.has("\\Seen"),
      isStarred: msg.flags.has("\\Flagged"),
      isSnoozed: false,
      rawBytes: msg.rawBytes,
      sizeBytes: msg.rawBytes.byteLength,
    });
  }
  return { envelopes, poison, maxSeenUid };
}

async function syncSingleImapFolder(args: {
  session: ImapSession;
  role: MailboxFolderRole;
  path: string;
  prev: ImapFolderCursor | undefined;
  remaining: number;
}) {
  const status = await args.session.selectFolder(args.path);
  const validityStr = String(status.uidValidity);
  const validityChanged = Boolean(
    args.prev?.uidValidity && args.prev.uidValidity !== validityStr,
  );
  const lastUid = validityChanged ? 0 : (args.prev?.lastUid ?? 0);

  // Critical RFC 3501 guard (Chatwoot #5081): only fetch when uidNext > lastUid + 1.
  if (status.uidNext <= lastUid + 1) {
    return {
      envelopes: [] as ProviderMessageEnvelope[],
      poison: [] as Array<{ externalMessageId: string; errorCode: string }>,
      hasMore: false,
      nextFolderCursor: buildImapCursor({
        path: args.path,
        validityStr,
        lastUid,
        highestModseq: status.highestModseq,
        prevModseq: args.prev?.highestModseq,
      }),
    };
  }

  const fetched = await args.session.fetchRange(
    args.path,
    `${lastUid + 1}:*`,
    args.remaining + 1,
  );
  const fresh = fetched
    .filter((m) => m.uid > lastUid)
    .sort((a, b) => a.uid - b.uid);
  const slice = fresh.slice(0, args.remaining);
  const { envelopes, poison, maxSeenUid } = mapImapSlice({
    path: args.path,
    validityStr,
    role: args.role,
    slice,
    lastUid,
  });

  return {
    envelopes,
    poison,
    hasMore: fresh.length > slice.length,
    nextFolderCursor: buildImapCursor({
      path: args.path,
      validityStr,
      lastUid: maxSeenUid,
      highestModseq: status.highestModseq,
      prevModseq: args.prev?.highestModseq,
    }),
  };
}

export async function discoverImapFolders(
  ctx: MailboxAdapterContext,
): Promise<Partial<Record<MailboxFolderRole, string>>> {
  const session = await openImapSession(ctx);
  try {
    const list = await session.list();
    return mapImapFolders(list, ctx.providerConfig.folderOverrides);
  } finally {
    await session.close();
  }
}

export async function syncImapDelta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const session = await openImapSession(ctx);
  try {
    const list = await session.list();
    const mapped = mapImapFolders(list, ctx.providerConfig.folderOverrides);
    const nextFolders: Partial<Record<MailboxFolderRole, ImapFolderCursor>> = {
      ...ctx.cursor.imapFolders,
    };
    const messages: ProviderMessageEnvelope[] = [];
    const poisonMessages: Array<{
      externalMessageId: string;
      errorCode: string;
    }> = [];
    let hasMore = false;

    const roles: MailboxFolderRole[] = ["inbox", "sent", "archive", "spam"];
    for (const role of roles) {
      const path = mapped[role];
      if (!path) continue;
      const remaining = Math.max(0, ctx.maxMessages - messages.length);
      if (remaining === 0) {
        hasMore = true;
        break;
      }
      const res = await syncSingleImapFolder({
        session,
        role,
        path,
        prev: nextFolders[role],
        remaining,
      });
      nextFolders[role] = res.nextFolderCursor;
      messages.push(...res.envelopes);
      poisonMessages.push(...res.poison);
      if (res.hasMore) hasMore = true;
    }

    return {
      messages,
      stateDeltas: [],
      poisonMessages,
      hasMore,
      nextCursor: {
        ...ctx.cursor,
        imapFolders: nextFolders,
        initialWindowDone: true,
      },
    };
  } finally {
    await session.close();
  }
}
