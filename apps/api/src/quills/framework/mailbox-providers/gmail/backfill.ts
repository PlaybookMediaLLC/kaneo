import type { MailboxFolderRole } from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import { providerFetchJson } from "../http";
import { type ProviderMessageEnvelope, MailboxProviderError } from "../types";

const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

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

export async function fetchSnoozedThreads(
  accessToken: string,
): Promise<Set<string>> {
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
  res: { threadId?: string; labelIds?: string[]; raw?: string },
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

export async function fetchGmailMessageBatch(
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

export async function listGmailWindowIds(args: {
  accessToken: string;
  maxMessages: number;
  query: string;
  pageToken?: string;
  includeProfile?: boolean;
}): Promise<{ ids: string[]; nextPageToken?: string; historyId?: string }> {
  const pageParam = args.pageToken
    ? `&pageToken=${encodeURIComponent(args.pageToken)}`
    : "";
  const listReq = providerFetchJson<{
    messages?: Array<{ id?: string }>;
    nextPageToken?: string;
  }>({
    provider: "gmail",
    url: `${GMAIL_BASE}/messages?includeSpamTrash=true&maxResults=${Math.min(args.maxMessages, 100)}&q=${encodeURIComponent(args.query)}${pageParam}`,
    headers: authHeader(args.accessToken),
  });
  const [profile, list] = args.includeProfile
    ? await Promise.all([
        providerFetchJson<{ historyId: string }>({
          provider: "gmail",
          url: `${GMAIL_BASE}/profile`,
          headers: authHeader(args.accessToken),
        }),
        listReq,
      ])
    : [undefined, await listReq];
  const ids = (list.messages ?? [])
    .map((m) => m.id)
    .filter((id): id is string => Boolean(id));
  return {
    ids,
    nextPageToken: list.nextPageToken,
    historyId: profile?.historyId,
  };
}

export async function drainGmailBackfill(args: {
  accessToken: string;
  initialWindowDone: boolean;
  backfillComplete: boolean | undefined;
  backfillCursor: string | null;
  budget: number;
  slice: readonly string[];
}): Promise<{
  ids: string[];
  backfillCursor: string | null;
  backfillComplete: boolean | undefined;
}> {
  if (
    !args.initialWindowDone ||
    args.backfillComplete !== false ||
    args.budget <= 0
  ) {
    return {
      ids: [],
      backfillCursor: args.backfillCursor,
      backfillComplete: args.backfillComplete,
    };
  }
  const bf = await listGmailWindowIds({
    accessToken: args.accessToken,
    maxMessages: args.budget,
    query: "older_than:30d -in:trash -in:drafts",
    pageToken:
      args.backfillCursor && args.backfillCursor !== "start"
        ? args.backfillCursor
        : undefined,
  });
  const seen = new Set(args.slice);
  return {
    ids: bf.ids.filter((id) => !seen.has(id)).slice(0, args.budget),
    backfillCursor: bf.nextPageToken ?? null,
    backfillComplete: !bf.nextPageToken,
  };
}
