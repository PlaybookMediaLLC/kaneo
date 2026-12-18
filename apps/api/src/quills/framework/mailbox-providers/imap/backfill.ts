import type { MailboxFolderRole } from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import type { ProviderMessageEnvelope, ProviderStateDelta } from "../types";
import type { ImapSession } from "./auth";

const INITIAL_WINDOW_DAYS = 30;
const FLAG_SYNC_WINDOW_UIDS = 100;

export function mapImapSlice(args: {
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

export async function syncImapFlagDeltas(args: {
  session: ImapSession;
  path: string;
  validityStr: string;
  lastUid: number;
  highestModseq?: bigint;
  prevModseq?: string;
}): Promise<ProviderStateDelta[]> {
  if (!args.session.fetchFlags || args.lastUid <= 0) return [];
  if (
    args.highestModseq !== undefined &&
    args.prevModseq !== undefined &&
    String(args.highestModseq) === args.prevModseq
  ) {
    return [];
  }
  const startUid = Math.max(1, args.lastUid - FLAG_SYNC_WINDOW_UIDS + 1);
  const changedSince =
    args.highestModseq !== undefined && args.prevModseq
      ? BigInt(args.prevModseq)
      : undefined;
  const snapshots = await args.session.fetchFlags(
    args.path,
    `${startUid}:${args.lastUid}`,
    changedSince,
  );
  return snapshots.map((snap) => ({
    externalMessageId: `${args.path}:${args.validityStr}:${snap.uid}`,
    isRead: snap.flags.has("\\Seen"),
    isStarred: snap.flags.has("\\Flagged"),
  }));
}

export async function fetchInitialImapWindow(args: {
  session: ImapSession;
  path: string;
  now: Date;
  remaining: number;
}): Promise<{
  fetched: Awaited<ReturnType<ImapSession["fetchRange"]>>;
  backfillUid?: number;
}> {
  if (!args.session.searchSince) {
    const fetched = await args.session.fetchRange(
      args.path,
      "1:*",
      args.remaining + 1,
    );
    return { fetched };
  }
  const since = new Date(args.now.getTime() - INITIAL_WINDOW_DAYS * 86_400_000);
  const recentUids = await args.session.searchSince(args.path, since);
  if (recentUids.length === 0) {
    const fetched = await args.session.fetchRange(
      args.path,
      "1:*",
      args.remaining + 1,
    );
    return { fetched };
  }
  const minRecent = recentUids[0]!;
  const fetched = await args.session.fetchRange(
    args.path,
    `${minRecent}:*`,
    args.remaining + 1,
  );
  return {
    fetched,
    backfillUid: minRecent > 1 ? minRecent - 1 : 0,
  };
}

export async function fetchImapBackfillChunk(args: {
  session: ImapSession;
  path: string;
  validityStr: string;
  role: MailboxFolderRole;
  backfillUid: number;
  budget: number;
}) {
  if (args.backfillUid <= 0 || args.budget <= 0) {
    return {
      envelopes: [] as ProviderMessageEnvelope[],
      poison: [] as Array<{ externalMessageId: string; errorCode: string }>,
      nextBackfillUid: args.backfillUid,
    };
  }
  let range: string;
  let nextBackfillUid: number;
  let minUid = 1;
  if (args.session.searchUidRange) {
    const existing = (
      await args.session.searchUidRange(args.path, `1:${args.backfillUid}`)
    ).sort((a, b) => a - b);
    if (existing.length === 0) {
      return { envelopes: [], poison: [], nextBackfillUid: 0 };
    }
    const target = existing.slice(-args.budget);
    range = target.join(",");
    minUid = target[0]!;
    nextBackfillUid = existing.length > target.length ? minUid - 1 : 0;
  } else {
    minUid = Math.max(1, args.backfillUid - args.budget + 1);
    range = `${minUid}:${args.backfillUid}`;
    nextBackfillUid = minUid - 1;
  }
  const fetched = await args.session.fetchRange(args.path, range, args.budget);
  const bounded = fetched.filter(
    (m) => m.uid >= minUid && m.uid <= args.backfillUid,
  );
  const { envelopes, poison } = mapImapSlice({
    path: args.path,
    validityStr: args.validityStr,
    role: args.role,
    slice: bounded,
    lastUid: 0,
  });
  return { envelopes, poison, nextBackfillUid };
}
