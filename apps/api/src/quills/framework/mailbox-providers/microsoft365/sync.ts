import type { MailboxFolderRole } from "../../../../database/quills/types";
import { assertAllowedProviderUrl, providerFetchJson } from "../http";
import {
  type MailboxAdapterContext,
  type MailboxOAuthCredentials,
  type ProviderMessageEnvelope,
  type ProviderStateDelta,
  type ProviderSyncBatch,
  MailboxProviderError,
} from "../types";
import { m365MailboxBasePath } from "./auth";
import {
  GRAPH_ORIGIN,
  type GraphDeltaItem,
  type GraphDeltaResponse,
  buildM365Headers,
  drainM365Backfill,
  fetchRawM365Mime,
} from "./backfill";

const INITIAL_WINDOW_DAYS = 30;

export const M365_WELL_KNOWN_FOLDERS: ReadonlyArray<{
  role: MailboxFolderRole;
  wellKnown: string;
}> = [
  { role: "inbox", wellKnown: "inbox" },
  { role: "sent", wellKnown: "sentitems" },
  { role: "archive", wellKnown: "archive" },
  { role: "spam", wellKnown: "junkemail" },
  { role: "drafts", wellKnown: "drafts" },
];

export const m365Headers = buildM365Headers;

export async function discoverM365Folders(
  ctx: MailboxAdapterContext,
): Promise<Partial<Record<MailboxFolderRole, string>>> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const discovered: Partial<Record<MailboxFolderRole, string>> = {};
  for (const { role, wellKnown } of M365_WELL_KNOWN_FOLDERS) {
    const res = await providerFetchJson<{ id: string }>({
      provider: "microsoft365",
      url: `${GRAPH_ORIGIN}${basePath}/mailFolders/${wellKnown}`,
      headers: m365Headers(creds.accessToken),
    });
    discovered[role] = res.id;
  }
  return discovered;
}

interface M365PendingPage {
  items: GraphDeltaItem[];
  afterLink?: string;
  hasMoreAfter: boolean;
}

function buildM365StateDelta(
  item: GraphDeltaItem,
  role: MailboxFolderRole,
): ProviderStateDelta {
  return {
    externalMessageId: item.id,
    externalThreadId: item.conversationId,
    ...(role !== "sent" ? { folderRole: role } : {}),
    ...(item.isRead !== undefined ? { isRead: Boolean(item.isRead) } : {}),
    ...(item.flag !== undefined
      ? { isStarred: item.flag.flagStatus === "flagged" }
      : {}),
  };
}

async function fetchFolderDelta(args: {
  accessToken: string;
  basePath: string;
  folderId: string;
  savedDeltaLink: string | undefined;
  pageSize: number;
  initialCutoffIso?: string;
}): Promise<{
  items: GraphDeltaItem[];
  nextLink?: string;
  deltaLink?: string;
}> {
  const top = Math.max(1, Math.min(args.pageSize, 25));
  const filterParam = args.initialCutoffIso
    ? `&$filter=${encodeURIComponent(`receivedDateTime ge ${args.initialCutoffIso}`)}`
    : "";
  const freshUrl = `${GRAPH_ORIGIN}${args.basePath}/mailFolders/${encodeURIComponent(args.folderId)}/messages/delta?$select=id,conversationId,isRead,isDraft,flag${filterParam}&$top=${top}`;
  const url = args.savedDeltaLink
    ? assertAllowedProviderUrl("microsoft365", args.savedDeltaLink).toString()
    : freshUrl;
  try {
    const res = await providerFetchJson<GraphDeltaResponse>({
      provider: "microsoft365",
      url,
      headers: m365Headers(args.accessToken),
    });
    return {
      items: res.value ?? [],
      nextLink: res["@odata.nextLink"],
      deltaLink: res["@odata.deltaLink"],
    };
  } catch (error) {
    if (
      error instanceof MailboxProviderError &&
      error.code === "cursor_expired"
    ) {
      const fallback = await providerFetchJson<GraphDeltaResponse>({
        provider: "microsoft365",
        url: freshUrl,
        headers: m365Headers(args.accessToken),
      });
      return {
        items: fallback.value ?? [],
        nextLink: fallback["@odata.nextLink"],
        deltaLink: fallback["@odata.deltaLink"],
      };
    }
    throw error;
  }
}

async function resolveFolderCandidates(args: {
  accessToken: string;
  basePath: string;
  folderId: string;
  deltaUrl: string | undefined;
  remaining: number;
  pending?: M365PendingPage;
  initialCutoffIso?: string;
}): Promise<M365PendingPage> {
  if (args.pending && args.pending.items.length > 0) return args.pending;
  const page = await fetchFolderDelta({
    accessToken: args.accessToken,
    basePath: args.basePath,
    folderId: args.folderId,
    savedDeltaLink: args.deltaUrl,
    pageSize: args.remaining,
    initialCutoffIso: args.initialCutoffIso,
  });
  return {
    items: page.items.filter((item) => !item["@removed"] && !item.isDraft),
    afterLink: page.nextLink ?? page.deltaLink ?? args.deltaUrl,
    hasMoreAfter: Boolean(page.nextLink),
  };
}

async function syncM365Folder(args: {
  accessToken: string;
  basePath: string;
  folderId: string;
  role: MailboxFolderRole;
  deltaUrl: string | undefined;
  pending?: M365PendingPage;
  remaining: number;
  initialCutoffIso?: string;
}) {
  const page = await resolveFolderCandidates(args);
  const batch = page.items.slice(0, args.remaining);
  const leftover = page.items.slice(args.remaining);
  const messages: ProviderMessageEnvelope[] = [];
  const stateDeltas: ProviderStateDelta[] = [];
  const isIncremental = Boolean(args.deltaUrl);
  for (const item of batch) {
    if (isIncremental) {
      stateDeltas.push(buildM365StateDelta(item, args.role));
    }
    const env = await fetchRawM365Mime(
      args.accessToken,
      args.basePath,
      item,
      args.role,
    );
    if (!env.skipReason) messages.push(env);
  }
  if (leftover.length > 0) {
    return {
      messages,
      stateDeltas,
      nextLink: args.deltaUrl,
      pending: {
        items: leftover,
        afterLink: page.afterLink,
        hasMoreAfter: page.hasMoreAfter,
      },
      hasMore: true,
    };
  }
  return {
    messages,
    stateDeltas,
    nextLink: page.afterLink,
    pending: undefined,
    hasMore: page.hasMoreAfter,
  };
}

async function syncAllM365Folders(args: {
  ctx: MailboxAdapterContext;
  accessToken: string;
  basePath: string;
  folderIds: Partial<Record<MailboxFolderRole, string>>;
  initialCutoffIso?: string;
}) {
  const nextDeltaLinks = { ...args.ctx.cursor.m365DeltaLinks };
  const nextPending: Partial<Record<MailboxFolderRole, M365PendingPage>> = {
    ...(args.ctx.cursor.m365PendingPages as
      | Partial<Record<MailboxFolderRole, M365PendingPage>>
      | undefined),
  };
  const messages: ProviderMessageEnvelope[] = [];
  const stateDeltas: ProviderStateDelta[] = [];
  let hasMore = false;
  for (const role of ["inbox", "sent", "archive", "spam"] as const) {
    const folderId = args.folderIds[role];
    if (!folderId) continue;
    if (messages.length >= args.ctx.maxMessages) {
      hasMore = true;
      break;
    }
    const res = await syncM365Folder({
      accessToken: args.accessToken,
      basePath: args.basePath,
      folderId,
      role,
      deltaUrl: nextDeltaLinks[role],
      pending: nextPending[role],
      remaining: args.ctx.maxMessages - messages.length,
      initialCutoffIso: nextDeltaLinks[role]
        ? undefined
        : args.initialCutoffIso,
    });
    messages.push(...res.messages);
    stateDeltas.push(...res.stateDeltas);
    if (res.nextLink) nextDeltaLinks[role] = res.nextLink;
    if (res.pending) nextPending[role] = res.pending;
    else delete nextPending[role];
    if (res.hasMore) hasMore = true;
  }
  return { nextDeltaLinks, nextPending, messages, stateDeltas, hasMore };
}

function shouldDrainM365Backfill(args: {
  initialWindowDone?: boolean;
  backfillComplete?: boolean;
  backfillCursor: string | null;
  hasMore: boolean;
  messagesCount: number;
  maxMessages: number;
  inboxFolderId?: string;
}): boolean {
  if (!args.initialWindowDone || args.backfillComplete !== false) return false;
  if (!args.backfillCursor || args.hasMore || !args.inboxFolderId) return false;
  // Drain backfill only on idle ticks so fixed Graph $top pages never truncate mid-page (#301).
  return args.messagesCount === 0 && args.maxMessages > 0;
}

function readM365BackfillState(
  cursor: MailboxAdapterContext["cursor"],
  hasMore: boolean,
) {
  return {
    messages: [] as ProviderMessageEnvelope[],
    backfillCursor: cursor.backfillCursor ?? null,
    backfillComplete: cursor.backfillComplete,
    m365BackfillNextLink:
      typeof cursor.m365BackfillNextLink === "string"
        ? cursor.m365BackfillNextLink
        : undefined,
    initialWindowDone: Boolean(cursor.initialWindowDone || !hasMore),
    hasMore,
  };
}

async function stepM365Backfill(args: {
  ctx: MailboxAdapterContext;
  accessToken: string;
  basePath: string;
  inboxFolderId?: string;
  initialCutoffIso?: string;
  hasMore: boolean;
  messagesCount: number;
}) {
  const c = args.ctx.cursor;
  const base = readM365BackfillState(c, args.hasMore);
  if (!c.initialWindowDone && base.initialWindowDone && args.initialCutoffIso) {
    return {
      ...base,
      backfillCursor: args.initialCutoffIso,
      backfillComplete: false,
    };
  }
  if (
    !shouldDrainM365Backfill({
      initialWindowDone: c.initialWindowDone,
      backfillComplete: base.backfillComplete,
      backfillCursor: base.backfillCursor,
      hasMore: args.hasMore,
      messagesCount: args.messagesCount,
      maxMessages: args.ctx.maxMessages,
      inboxFolderId: args.inboxFolderId,
    })
  ) {
    return base;
  }
  const bf = await drainM365Backfill({
    accessToken: args.accessToken,
    basePath: args.basePath,
    folderId: args.inboxFolderId!,
    cutoffIso: base.backfillCursor!,
    savedLink: base.m365BackfillNextLink,
    remaining: args.ctx.maxMessages - args.messagesCount,
  });
  return {
    ...base,
    messages: bf.messages,
    backfillComplete: bf.done,
    m365BackfillNextLink: bf.nextLink,
    hasMore: args.hasMore || !bf.done,
  };
}

export async function syncM365Delta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const { accessToken } = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const folderIds =
    ctx.providerConfig.folderOverrides ?? (await discoverM365Folders(ctx));
  const initialCutoffIso = !ctx.cursor.initialWindowDone
    ? new Date(
        (ctx.now ?? new Date()).getTime() - INITIAL_WINDOW_DAYS * 86_400_000,
      ).toISOString()
    : undefined;
  const synced = await syncAllM365Folders({
    ctx,
    accessToken,
    basePath,
    folderIds,
    initialCutoffIso,
  });
  const bf = await stepM365Backfill({
    ctx,
    accessToken,
    basePath,
    inboxFolderId: folderIds.inbox,
    initialCutoffIso,
    hasMore: synced.hasMore,
    messagesCount: synced.messages.length,
  });
  return {
    messages: [...synced.messages, ...bf.messages],
    stateDeltas: synced.stateDeltas,
    hasMore: bf.hasMore,
    nextCursor: {
      ...ctx.cursor,
      m365DeltaLinks: synced.nextDeltaLinks,
      m365PendingPages:
        Object.keys(synced.nextPending).length > 0
          ? synced.nextPending
          : undefined,
      m365BackfillNextLink: bf.m365BackfillNextLink,
      initialWindowDone: bf.initialWindowDone,
      backfillCursor: bf.backfillCursor,
      backfillComplete: bf.backfillComplete,
    },
  };
}
