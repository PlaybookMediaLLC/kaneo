import type { MailboxFolderRole } from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import {
  assertAllowedProviderUrl,
  providerFetchBytes,
  providerFetchJson,
} from "../http";
import {
  type MailboxAdapterContext,
  type MailboxOAuthCredentials,
  type ProviderMessageEnvelope,
  type ProviderSyncBatch,
  MailboxProviderError,
} from "../types";
import { m365MailboxBasePath } from "./auth";

const GRAPH_ORIGIN = "https://graph.microsoft.com";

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

export function m365Headers(
  accessToken: string,
  extra?: Record<string, string>,
) {
  return {
    authorization: `Bearer ${accessToken}`,
    // Mandatory on 100% of Microsoft Graph calls so message IDs never mutate on Move (Front #301).
    Prefer: 'IdType="ImmutableId"',
    ...extra,
  };
}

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

interface GraphDeltaItem {
  id: string;
  conversationId?: string;
  isRead?: boolean;
  isDraft?: boolean;
  flag?: { flagStatus?: string };
  "@removed"?: { reason?: string };
}

interface GraphDeltaResponse {
  value?: GraphDeltaItem[];
  "@odata.nextLink"?: string;
  "@odata.deltaLink"?: string;
}

interface M365PendingPage {
  items: GraphDeltaItem[];
  afterLink?: string;
  hasMoreAfter: boolean;
}

async function fetchFolderDelta(args: {
  accessToken: string;
  basePath: string;
  folderId: string;
  savedDeltaLink: string | undefined;
  pageSize: number;
}): Promise<{
  items: GraphDeltaItem[];
  nextLink?: string;
  deltaLink?: string;
}> {
  const top = Math.max(1, Math.min(args.pageSize, 25));
  const freshUrl = `${GRAPH_ORIGIN}${args.basePath}/mailFolders/${encodeURIComponent(args.folderId)}/messages/delta?$select=id,conversationId,isRead,isDraft,flag&$top=${top}`;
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

async function fetchRawM365Mime(
  accessToken: string,
  basePath: string,
  item: GraphDeltaItem,
  role: MailboxFolderRole,
): Promise<ProviderMessageEnvelope> {
  try {
    const rawBytes = await providerFetchBytes({
      provider: "microsoft365",
      url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(item.id)}/$value`,
      headers: m365Headers(accessToken),
      maxBytes: MAX_RAW_EML_BYTES,
    });
    return {
      externalMessageId: item.id,
      externalThreadId: item.conversationId ?? null,
      folderRole: role,
      isRead: Boolean(item.isRead),
      isStarred: item.flag?.flagStatus === "flagged",
      isSnoozed: false,
      rawBytes,
      sizeBytes: rawBytes.byteLength,
    };
  } catch (error) {
    if (error instanceof MailboxProviderError && error.code === "not_found") {
      return {
        externalMessageId: item.id,
        folderRole: role,
        isRead: true,
        isStarred: false,
        isSnoozed: false,
        skipReason: "not_found",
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
}): Promise<M365PendingPage> {
  if (args.pending && args.pending.items.length > 0) return args.pending;
  const page = await fetchFolderDelta({
    accessToken: args.accessToken,
    basePath: args.basePath,
    folderId: args.folderId,
    savedDeltaLink: args.deltaUrl,
    pageSize: args.remaining,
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
}): Promise<{
  messages: ProviderMessageEnvelope[];
  nextLink?: string;
  pending?: M365PendingPage;
  hasMore: boolean;
}> {
  const page = await resolveFolderCandidates(args);
  const batch = page.items.slice(0, args.remaining);
  const leftover = page.items.slice(args.remaining);
  const messages: ProviderMessageEnvelope[] = [];
  for (const item of batch) {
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
    nextLink: page.afterLink,
    pending: undefined,
    hasMore: page.hasMoreAfter,
  };
}

export async function syncM365Delta(
  ctx: MailboxAdapterContext,
): Promise<ProviderSyncBatch> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const folderIds =
    ctx.providerConfig.folderOverrides ?? (await discoverM365Folders(ctx));
  const nextDeltaLinks: Partial<Record<MailboxFolderRole, string>> = {
    ...ctx.cursor.m365DeltaLinks,
  };
  const nextPending: Partial<Record<MailboxFolderRole, M365PendingPage>> = {
    ...(ctx.cursor.m365PendingPages as
      | Partial<Record<MailboxFolderRole, M365PendingPage>>
      | undefined),
  };
  const messages: ProviderMessageEnvelope[] = [];
  let hasMore = false;

  for (const role of ["inbox", "sent", "archive", "spam"] as const) {
    const folderId = folderIds[role];
    if (!folderId) continue;
    if (messages.length >= ctx.maxMessages) {
      hasMore = true;
      break;
    }
    const res = await syncM365Folder({
      accessToken: creds.accessToken,
      basePath,
      folderId,
      role,
      deltaUrl: nextDeltaLinks[role],
      pending: nextPending[role],
      remaining: ctx.maxMessages - messages.length,
    });
    messages.push(...res.messages);
    if (res.nextLink) nextDeltaLinks[role] = res.nextLink;
    if (res.pending) nextPending[role] = res.pending;
    else delete nextPending[role];
    if (res.hasMore) hasMore = true;
  }

  return {
    messages,
    stateDeltas: [],
    hasMore,
    nextCursor: {
      ...ctx.cursor,
      m365DeltaLinks: nextDeltaLinks,
      m365PendingPages:
        Object.keys(nextPending).length > 0 ? nextPending : undefined,
      initialWindowDone: true,
    },
  };
}
