import type { MailboxFolderRole } from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import { providerFetchJson } from "../http";
import {
  type MailboxAdapterContext,
  type MailboxOAuthCredentials,
  type ProviderMessageEnvelope,
  type ProviderStateDelta,
  type ProviderSyncBatch,
  MailboxProviderError,
} from "../types";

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

function authHeader(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

function classifyFolder(labels: readonly string[]): MailboxFolderRole {
  if (labels.includes("SPAM")) return "spam";
  if (labels.includes("DRAFT")) return "drafts";
  if (labels.includes("SENT") && !labels.includes("INBOX")) return "sent";
  if (labels.includes("INBOX")) return "inbox";
  return "archive";
}

async function fetchSnoozedThreads(accessToken: string): Promise<Set<string>> {
  const res = await providerFetchJson<{ threads?: Array<{ id?: string }> }>({
    provider: "gmail",
    url: `${GMAIL_BASE}/threads?q=${encodeURIComponent("in:snoozed")}&maxResults=100`,
    headers: authHeader(accessToken),
  });
  return new Set(
    (res.threads ?? [])
      .map((t) => t.id)
      .filter((id): id is string => Boolean(id)),
  );
}

function buildFetchedEnvelope(
  id: string,
  res: {
    threadId?: string;
    labelIds?: string[];
    raw?: string;
  },
  snoozedThreads: ReadonlySet<string>,
): ProviderMessageEnvelope {
  const labels = res.labelIds ?? [];
  const isSnoozed = Boolean(res.threadId && snoozedThreads.has(res.threadId));
  if (labels.includes("DRAFT") || labels.includes("TRASH")) {
    return {
      externalMessageId: id,
      externalThreadId: res.threadId ?? null,
      folderRole: "drafts",
      isRead: true,
      isStarred: false,
      isSnoozed: false,
      skipReason: "draft",
    };
  }
  const rawBytes = res.raw
    ? new Uint8Array(Buffer.from(res.raw, "base64url"))
    : new Uint8Array(0);
  const base: ProviderMessageEnvelope = {
    externalMessageId: id,
    externalThreadId: res.threadId ?? null,
    folderRole: classifyFolder(labels),
    isRead: !labels.includes("UNREAD"),
    isStarred: labels.includes("STARRED"),
    isSnoozed,
    sizeBytes: rawBytes.byteLength,
  };
  return rawBytes.byteLength > MAX_RAW_EML_BYTES
    ? { ...base, skipReason: "oversize" }
    : { ...base, rawBytes };
}

async function fetchRawMessage(
  accessToken: string,
  id: string,
  snoozedThreads: ReadonlySet<string>,
): Promise<ProviderMessageEnvelope> {
  try {
    const res = await providerFetchJson<{
      id: string;
      threadId?: string;
      labelIds?: string[];
      sizeEstimate?: number;
      raw?: string;
    }>({
      provider: "gmail",
      url: `${GMAIL_BASE}/messages/${encodeURIComponent(id)}?format=raw`,
      headers: authHeader(accessToken),
    });
    return buildFetchedEnvelope(id, res, snoozedThreads);
  } catch (error) {
    if (error instanceof MailboxProviderError && error.code === "not_found") {
      return {
        externalMessageId: id,
        folderRole: "inbox",
        isRead: true,
        isStarred: false,
        isSnoozed: false,
        skipReason: "not_found",
      };
    }
    throw error;
  }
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

async function listBoundedLookbackIds(
  accessToken: string,
  maxMessages: number,
): Promise<{ ids: string[]; historyId: string }> {
  const [profile, list] = await Promise.all([
    providerFetchJson<{ historyId: string }>({
      provider: "gmail",
      url: `${GMAIL_BASE}/profile`,
      headers: authHeader(accessToken),
    }),
    providerFetchJson<{ messages?: Array<{ id?: string }> }>({
      provider: "gmail",
      url: `${GMAIL_BASE}/messages?includeSpamTrash=true&maxResults=${Math.min(maxMessages, 100)}&q=${encodeURIComponent("-in:trash -in:drafts")}`,
      headers: authHeader(accessToken),
    }),
  ]);
  const ids = (list.messages ?? [])
    .map((m) => m.id)
    .filter((id): id is string => Boolean(id));
  return { ids, historyId: profile.historyId };
}

interface GmailCandidateResult {
  candidateIds: string[];
  stateDeltas: ProviderStateDelta[];
  nextHistoryId: string | undefined;
  nextPageToken?: string;
  pendingHistoryId?: string;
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
      const fb = await listBoundedLookbackIds(
        args.accessToken,
        args.maxMessages,
      );
      return {
        candidateIds: fb.ids,
        stateDeltas: [],
        nextHistoryId: fb.historyId,
      };
    }
    throw error;
  }
}

async function resolveGmailCandidates(args: {
  accessToken: string;
  historyId: string | undefined;
  maxMessages: number;
  snoozedThreads: ReadonlySet<string>;
  prevSnoozed: ReadonlySet<string>;
  pendingIds: string[];
  pageToken: string | undefined;
  pendingHistoryId: string | undefined;
}): Promise<GmailCandidateResult> {
  if (!args.historyId) {
    const initial = await listBoundedLookbackIds(
      args.accessToken,
      args.maxMessages,
    );
    return {
      candidateIds: initial.ids,
      stateDeltas: [],
      nextHistoryId: initial.historyId,
    };
  }
  if (args.pendingIds.length > 0) {
    return {
      candidateIds: args.pendingIds,
      stateDeltas: [],
      nextHistoryId: args.historyId,
      nextPageToken: args.pageToken,
      pendingHistoryId: args.pendingHistoryId,
    };
  }
  return fetchGmailHistoryCandidates({ ...args, historyId: args.historyId });
}

async function fetchGmailMessageBatch(
  accessToken: string,
  ids: readonly string[],
  snoozedThreads: ReadonlySet<string>,
) {
  const messages: ProviderMessageEnvelope[] = [];
  const poisonMessages: Array<{
    externalMessageId: string;
    errorCode: string;
  }> = [];
  for (const id of ids) {
    const env = await fetchRawMessage(accessToken, id, snoozedThreads);
    if (env.skipReason === "oversize") {
      poisonMessages.push({ externalMessageId: id, errorCode: "oversize" });
    } else if (!env.skipReason) {
      messages.push(env);
    }
  }
  return { messages, poisonMessages };
}

/**
 * Gmail incremental delta sync:
 * - Uses `history.list` with full `nextPageToken` + pending-ID draining so >25-message
 *   bursts never advance `gmailHistoryId` past uningested emails (#301).
 * - Falls back to bounded `includeSpamTrash=true` lookback on `404` expired historyId.
 * - Reconciles Gmail snooze via `threads.list?q=in:snoozed` and skips vanished `404` messages.
 */
export async function syncGmailDelta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const snoozedThreads = await fetchSnoozedThreads(creds.accessToken);
  const resolved = await resolveGmailCandidates({
    accessToken: creds.accessToken,
    historyId: ctx.cursor.gmailHistoryId,
    maxMessages: ctx.maxMessages,
    snoozedThreads,
    prevSnoozed: new Set<string>(ctx.cursor.gmailSnoozedThreadIds ?? []),
    pendingIds: Array.isArray(ctx.cursor.gmailPendingIds)
      ? (ctx.cursor.gmailPendingIds as string[])
      : [],
    pageToken:
      typeof ctx.cursor.gmailPageToken === "string"
        ? ctx.cursor.gmailPageToken
        : undefined,
    pendingHistoryId:
      typeof ctx.cursor.gmailPendingHistoryId === "string"
        ? ctx.cursor.gmailPendingHistoryId
        : undefined,
  });
  const slice = resolved.candidateIds.slice(0, ctx.maxMessages);
  const remainingIds = resolved.candidateIds.slice(ctx.maxMessages);
  const { messages, poisonMessages } = await fetchGmailMessageBatch(
    creds.accessToken,
    slice,
    snoozedThreads,
  );
  const hasMore = remainingIds.length > 0 || Boolean(resolved.nextPageToken);
  const finalHistoryId = hasMore
    ? resolved.nextHistoryId
    : (resolved.pendingHistoryId ?? resolved.nextHistoryId);

  return {
    messages,
    stateDeltas: resolved.stateDeltas,
    poisonMessages,
    hasMore,
    nextCursor: {
      ...ctx.cursor,
      gmailHistoryId: finalHistoryId,
      gmailPendingIds: remainingIds.length ? remainingIds : undefined,
      gmailPageToken: hasMore ? resolved.nextPageToken : undefined,
      gmailPendingHistoryId: hasMore ? resolved.pendingHistoryId : undefined,
      gmailSnoozedThreadIds: [...snoozedThreads],
      initialWindowDone: true,
    },
  };
}
