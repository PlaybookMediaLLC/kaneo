import type {
  ImapFolderCursor,
  MailboxFolderRole,
} from "../../../../database/quills/types";
import type {
  MailboxAdapterContext,
  ProviderMessageEnvelope,
  ProviderStateDelta,
  ProviderSyncBatch,
} from "../types";
import { type ImapFolderInfo, type ImapSession, openImapSession } from "./auth";
import {
  fetchImapBackfillChunk,
  fetchInitialImapWindow,
  mapImapSlice,
  syncImapFlagDeltas,
} from "./backfill";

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
  const mapped: Partial<Record<MailboxFolderRole, string>> = { ...overrides };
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
  backfillUid?: number;
}): ImapFolderCursor {
  return {
    providerFolderId: args.path,
    uidValidity: args.validityStr,
    lastUid: args.lastUid,
    highestModseq: args.highestModseq
      ? String(args.highestModseq)
      : args.prevModseq,
    ...(args.backfillUid !== undefined
      ? { backfillUid: args.backfillUid }
      : {}),
  };
}

async function fetchNewFolderMessages(args: {
  session: ImapSession;
  role: MailboxFolderRole;
  path: string;
  validityStr: string;
  lastUid: number;
  uidNext: number;
  backfillUid: number | undefined;
  remaining: number;
  now: Date;
}) {
  // Critical RFC 3501 guard (Chatwoot #5081): only fetch new mail when uidNext > lastUid + 1.
  if (args.uidNext <= args.lastUid + 1) {
    return {
      envelopes: [] as ProviderMessageEnvelope[],
      poison: [] as Array<{ externalMessageId: string; errorCode: string }>,
      maxSeenUid: args.lastUid,
      backfillUid: args.backfillUid,
      hasMore: false,
    };
  }
  const initial =
    args.lastUid === 0 && args.backfillUid === undefined
      ? await fetchInitialImapWindow({
          session: args.session,
          path: args.path,
          now: args.now,
          remaining: args.remaining,
        })
      : {
          fetched: await args.session.fetchRange(
            args.path,
            `${args.lastUid + 1}:*`,
            args.remaining + 1,
          ),
          backfillUid: args.backfillUid,
        };
  const fresh = initial.fetched
    .filter((m) => m.uid > args.lastUid)
    .sort((a, b) => a.uid - b.uid);
  const slice = fresh.slice(0, args.remaining);
  const mapped = mapImapSlice({
    path: args.path,
    validityStr: args.validityStr,
    role: args.role,
    slice,
    lastUid: args.lastUid,
  });
  return {
    ...mapped,
    backfillUid: initial.backfillUid,
    hasMore: fresh.length > slice.length,
  };
}

async function maybeBackfillImapFolder(args: {
  session: ImapSession;
  path: string;
  validityStr: string;
  role: MailboxFolderRole;
  backfillUid: number | undefined;
  hasMore: boolean;
  remaining: number;
  envelopes: ProviderMessageEnvelope[];
  poison: Array<{ externalMessageId: string; errorCode: string }>;
}) {
  const budget = Math.max(0, args.remaining - args.envelopes.length);
  if (
    args.hasMore ||
    !args.backfillUid ||
    args.backfillUid <= 0 ||
    budget <= 0
  ) {
    return { backfillUid: args.backfillUid, hasMore: args.hasMore };
  }
  const bf = await fetchImapBackfillChunk({
    session: args.session,
    path: args.path,
    validityStr: args.validityStr,
    role: args.role,
    backfillUid: args.backfillUid,
    budget,
  });
  args.envelopes.push(...bf.envelopes);
  args.poison.push(...bf.poison);
  return {
    backfillUid: bf.nextBackfillUid,
    hasMore: args.hasMore || bf.nextBackfillUid > 0,
  };
}

async function syncSingleImapFolder(args: {
  session: ImapSession;
  role: MailboxFolderRole;
  path: string;
  prev: ImapFolderCursor | undefined;
  remaining: number;
  now: Date;
}) {
  const { session, role, path, prev, remaining, now } = args;
  const status = await session.selectFolder(path);
  const validityStr = String(status.uidValidity);
  const validityChanged = Boolean(
    prev?.uidValidity && prev.uidValidity !== validityStr,
  );
  const lastUid = validityChanged ? 0 : (prev?.lastUid ?? 0);
  const stateDeltas =
    !validityChanged && lastUid > 0
      ? await syncImapFlagDeltas({
          session,
          path,
          validityStr,
          lastUid,
          highestModseq: status.highestModseq,
          prevModseq: prev?.highestModseq,
        })
      : [];
  return finishSingleImapFolder({
    session,
    role,
    path,
    validityStr,
    lastUid,
    uidNext: status.uidNext,
    highestModseq: status.highestModseq,
    prevModseq: prev?.highestModseq,
    backfillUid: validityChanged ? undefined : prev?.backfillUid,
    remaining,
    now,
    stateDeltas,
  });
}

async function finishSingleImapFolder(args: {
  session: ImapSession;
  role: MailboxFolderRole;
  path: string;
  validityStr: string;
  lastUid: number;
  uidNext: number;
  highestModseq?: bigint;
  prevModseq?: string;
  backfillUid: number | undefined;
  remaining: number;
  now: Date;
  stateDeltas: ProviderStateDelta[];
}) {
  const fresh = await fetchNewFolderMessages(args);
  const bf = await maybeBackfillImapFolder({
    ...args,
    backfillUid: fresh.backfillUid,
    hasMore: fresh.hasMore,
    envelopes: fresh.envelopes,
    poison: fresh.poison,
  });
  return {
    envelopes: fresh.envelopes,
    stateDeltas: args.stateDeltas,
    poison: fresh.poison,
    hasMore: bf.hasMore,
    nextFolderCursor: buildImapCursor({
      path: args.path,
      validityStr: args.validityStr,
      lastUid: fresh.maxSeenUid,
      highestModseq: args.highestModseq,
      prevModseq: args.prevModseq,
      backfillUid: bf.backfillUid,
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

async function syncAllImapFolders(
  session: ImapSession,
  ctx: MailboxAdapterContext,
) {
  const mapped = mapImapFolders(
    await session.list(),
    ctx.providerConfig.folderOverrides,
  );
  const nextFolders: Partial<Record<MailboxFolderRole, ImapFolderCursor>> = {
    ...ctx.cursor.imapFolders,
  };
  const messages: ProviderMessageEnvelope[] = [];
  const stateDeltas: ProviderStateDelta[] = [];
  const poisonMessages: Array<{
    externalMessageId: string;
    errorCode: string;
  }> = [];
  let hasMore = false;
  const now = ctx.now ?? new Date();
  for (const role of ["inbox", "sent", "archive", "spam"] as const) {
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
      now,
    });
    nextFolders[role] = res.nextFolderCursor;
    messages.push(...res.envelopes);
    stateDeltas.push(...res.stateDeltas);
    poisonMessages.push(...res.poison);
    if (res.hasMore) hasMore = true;
  }
  return {
    mapped,
    nextFolders,
    messages,
    stateDeltas,
    poisonMessages,
    hasMore,
  };
}

export async function syncImapDelta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const session = await openImapSession(ctx);
  try {
    const res = await syncAllImapFolders(session, ctx);
    const allMappedVisited = (
      ["inbox", "sent", "archive", "spam"] as const
    ).every((role) => !res.mapped[role] || Boolean(res.nextFolders[role]));
    const anyBackfillRemaining = Object.values(res.nextFolders).some(
      (f) => f && typeof f.backfillUid === "number" && f.backfillUid > 0,
    );
    return {
      messages: res.messages,
      stateDeltas: res.stateDeltas,
      poisonMessages: res.poisonMessages,
      hasMore: res.hasMore || anyBackfillRemaining,
      nextCursor: {
        ...ctx.cursor,
        imapFolders: res.nextFolders,
        initialWindowDone: Boolean(
          ctx.cursor.initialWindowDone || allMappedVisited,
        ),
        backfillComplete: !anyBackfillRemaining,
      },
    };
  } finally {
    await session.close();
  }
}
