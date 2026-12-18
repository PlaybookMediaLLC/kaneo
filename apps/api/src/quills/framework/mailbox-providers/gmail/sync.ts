import { providerFetchJson } from "../http";
import {
  type MailboxAdapterContext,
  type MailboxOAuthCredentials,
  type ProviderStateDelta,
  type ProviderSyncBatch,
  MailboxProviderError,
} from "../types";
import {
  drainGmailBackfill,
  fetchGmailMessageBatch,
  fetchSnoozedThreads,
  listGmailWindowIds,
} from "./backfill";

const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

interface GmailHistoryEntry {
  id?: string;
  messagesAdded?: Array<{ message?: { id?: string; threadId?: string } }>;
  labelsAdded?: Array<{
    message?: { id?: string; threadId?: string };
    labelIds?: string[];
  }>;
  labelsRemoved?: Array<{
    message?: { id?: string; threadId?: string };
    labelIds?: string[];
  }>;
}

interface GmailCandidateResult {
  candidateIds: string[];
  stateDeltas: ProviderStateDelta[];
  nextHistoryId: string | undefined;
  nextPageToken?: string;
  pendingHistoryId?: string;
  initialWindowPageToken?: string;
  completedInitialWindow?: boolean;
}

function authHeader(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

function pushLabelAddedDeltas(
  item: NonNullable<GmailHistoryEntry["labelsAdded"]>[number],
  out: ProviderStateDelta[],
) {
  const msgId = item.message?.id;
  if (!msgId) return;
  const base = {
    externalMessageId: msgId,
    externalThreadId: item.message?.threadId,
  };
  const labels = item.labelIds ?? [];
  if (labels.includes("SPAM")) out.push({ ...base, folderRole: "spam" });
  if (labels.includes("INBOX")) {
    out.push({ ...base, folderRole: "inbox", isSnoozed: false });
  }
  if (labels.includes("STARRED")) out.push({ ...base, isStarred: true });
  if (labels.includes("UNREAD")) out.push({ ...base, isRead: false });
}

function pushLabelRemovedDeltas(
  item: NonNullable<GmailHistoryEntry["labelsRemoved"]>[number],
  snoozedThreads: ReadonlySet<string>,
  out: ProviderStateDelta[],
) {
  const msgId = item.message?.id;
  if (!msgId) return;
  const threadId = item.message?.threadId;
  const base = { externalMessageId: msgId, externalThreadId: threadId };
  const labels = item.labelIds ?? [];
  if (labels.includes("INBOX")) {
    const snoozed = Boolean(threadId && snoozedThreads.has(threadId));
    out.push(
      snoozed
        ? { ...base, isSnoozed: true }
        : { ...base, folderRole: "archive" },
    );
  }
  if (labels.includes("STARRED")) out.push({ ...base, isStarred: false });
  if (labels.includes("UNREAD")) out.push({ ...base, isRead: true });
}

function collectHistoryChanges(
  history: readonly GmailHistoryEntry[],
  snoozedThreads: ReadonlySet<string>,
  prevSnoozed: ReadonlySet<string>,
) {
  const addedIds = new Set<string>();
  const stateDeltas: ProviderStateDelta[] = [];
  for (const entry of history) {
    for (const item of entry.messagesAdded ?? []) {
      if (item.message?.id) addedIds.add(item.message.id);
    }
    for (const item of entry.labelsAdded ?? []) {
      pushLabelAddedDeltas(item, stateDeltas);
    }
    for (const item of entry.labelsRemoved ?? []) {
      pushLabelRemovedDeltas(item, snoozedThreads, stateDeltas);
    }
  }
  for (const threadId of prevSnoozed) {
    if (!snoozedThreads.has(threadId)) {
      stateDeltas.push({ externalThreadId: threadId, isSnoozed: false });
    }
  }
  return { addedIds: [...addedIds], stateDeltas };
}

async function fetchGmailHistoryCandidates(args: {
  accessToken: string;
  historyId: string;
  maxMessages: number;
  snoozedThreads: ReadonlySet<string>;
  prevSnoozed: ReadonlySet<string>;
  pageToken: string | undefined;
  pendingHistoryId: string | undefined;
}): Promise<GmailCandidateResult> {
  try {
    const pageParam = args.pageToken
      ? `&pageToken=${encodeURIComponent(args.pageToken)}`
      : "";
    const hist = await providerFetchJson<{
      historyId?: string;
      nextPageToken?: string;
      history?: GmailHistoryEntry[];
    }>({
      provider: "gmail",
      url: `${GMAIL_BASE}/history?startHistoryId=${encodeURIComponent(args.historyId)}&maxResults=100${pageParam}`,
      headers: authHeader(args.accessToken),
    });
    const collected = collectHistoryChanges(
      hist.history ?? [],
      args.snoozedThreads,
      args.prevSnoozed,
    );
    return {
      candidateIds: collected.addedIds,
      stateDeltas: collected.stateDeltas,
      nextHistoryId: args.historyId,
      nextPageToken: hist.nextPageToken,
      pendingHistoryId:
        hist.historyId ?? args.pendingHistoryId ?? args.historyId,
    };
  } catch (error) {
    if (error instanceof MailboxProviderError && error.code === "not_found") {
      const fb = await listGmailWindowIds({
        accessToken: args.accessToken,
        maxMessages: args.maxMessages,
        query: "newer_than:30d -in:trash -in:drafts",
        includeProfile: true,
      });
      return {
        candidateIds: fb.ids,
        stateDeltas: [],
        nextHistoryId: fb.historyId,
      };
    }
    throw error;
  }
}

async function resolveGmailCandidates(
  ctx: MailboxAdapterContext,
  accessToken: string,
  snoozedThreads: ReadonlySet<string>,
): Promise<GmailCandidateResult> {
  const c = ctx.cursor;
  const initialPageToken =
    typeof c.gmailInitialPageToken === "string"
      ? c.gmailInitialPageToken
      : undefined;
  if (!c.gmailHistoryId || (!c.initialWindowDone && initialPageToken)) {
    const initial = await listGmailWindowIds({
      accessToken,
      maxMessages: ctx.maxMessages,
      query: "newer_than:30d -in:trash -in:drafts",
      pageToken: initialPageToken,
      includeProfile: !c.gmailHistoryId,
    });
    return {
      candidateIds: initial.ids,
      stateDeltas: [],
      nextHistoryId: c.gmailHistoryId ?? initial.historyId,
      initialWindowPageToken: initial.nextPageToken,
      completedInitialWindow: !initial.nextPageToken,
    };
  }
  const pendingIds = Array.isArray(c.gmailPendingIds)
    ? (c.gmailPendingIds as string[])
    : [];
  const pageToken =
    typeof c.gmailPageToken === "string" ? c.gmailPageToken : undefined;
  const pendingHistoryId =
    typeof c.gmailPendingHistoryId === "string"
      ? c.gmailPendingHistoryId
      : undefined;
  if (pendingIds.length > 0) {
    return {
      candidateIds: pendingIds,
      stateDeltas: [],
      nextHistoryId: c.gmailHistoryId,
      nextPageToken: pageToken,
      pendingHistoryId,
    };
  }
  return fetchGmailHistoryCandidates({
    accessToken,
    historyId: c.gmailHistoryId,
    maxMessages: ctx.maxMessages,
    snoozedThreads,
    prevSnoozed: new Set<string>(c.gmailSnoozedThreadIds ?? []),
    pageToken,
    pendingHistoryId,
  });
}

async function resolveGmailBackfill(args: {
  ctx: MailboxAdapterContext;
  accessToken: string;
  resolved: GmailCandidateResult;
  slice: readonly string[];
  remainingIds: readonly string[];
}) {
  const { ctx, resolved, slice, remainingIds } = args;
  const initialWindowDone = resolved.initialWindowPageToken
    ? false
    : Boolean(
        ctx.cursor.initialWindowDone ||
        resolved.completedInitialWindow ||
        remainingIds.length === 0,
      );
  const startBackfill =
    Boolean(resolved.completedInitialWindow) &&
    remainingIds.length === 0 &&
    ctx.cursor.backfillComplete === undefined;
  const backfillComplete = startBackfill ? false : ctx.cursor.backfillComplete;
  const backfillCursor = startBackfill
    ? "start"
    : (ctx.cursor.backfillCursor ?? null);
  const canDrain = remainingIds.length === 0 && !resolved.nextPageToken;
  const backfill = canDrain
    ? await drainGmailBackfill({
        accessToken: args.accessToken,
        initialWindowDone,
        backfillComplete,
        backfillCursor,
        budget: Math.max(0, ctx.maxMessages - slice.length),
        slice,
      })
    : { ids: [], backfillCursor, backfillComplete };
  return { initialWindowDone, backfill };
}

/**
 * Gmail incremental delta sync (#301): 30-day initial window + bounded background
 * history backfill, full nextPageToken draining, expired historyId fallback, and snooze reconciliation.
 */
export async function syncGmailDelta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const { accessToken } = ctx.credentials as MailboxOAuthCredentials;
  const snoozedThreads = await fetchSnoozedThreads(accessToken);
  const resolved = await resolveGmailCandidates(
    ctx,
    accessToken,
    snoozedThreads,
  );
  const slice = resolved.candidateIds.slice(0, ctx.maxMessages);
  const remainingIds = resolved.candidateIds.slice(ctx.maxMessages);
  const { initialWindowDone, backfill } = await resolveGmailBackfill({
    ctx,
    accessToken,
    resolved,
    slice,
    remainingIds,
  });
  const { messages, poisonMessages } = await fetchGmailMessageBatch(
    accessToken,
    [...slice, ...backfill.ids],
    snoozedThreads,
  );
  const hasHistoryMore =
    remainingIds.length > 0 || Boolean(resolved.nextPageToken);
  const hasMore =
    hasHistoryMore ||
    Boolean(resolved.initialWindowPageToken) ||
    backfill.backfillComplete === false;
  return {
    messages,
    stateDeltas: resolved.stateDeltas,
    poisonMessages,
    hasMore,
    nextCursor: {
      ...ctx.cursor,
      gmailHistoryId: hasHistoryMore
        ? resolved.nextHistoryId
        : (resolved.pendingHistoryId ?? resolved.nextHistoryId),
      gmailPendingIds: remainingIds.length ? remainingIds : undefined,
      gmailPageToken: hasHistoryMore ? resolved.nextPageToken : undefined,
      gmailPendingHistoryId: hasHistoryMore
        ? resolved.pendingHistoryId
        : undefined,
      gmailInitialPageToken: resolved.initialWindowPageToken,
      gmailSnoozedThreadIds: [...snoozedThreads],
      initialWindowDone,
      backfillCursor: backfill.backfillCursor,
      backfillComplete: backfill.backfillComplete,
    },
  };
}
