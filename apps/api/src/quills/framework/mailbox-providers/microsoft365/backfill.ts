import type { MailboxFolderRole } from "../../../../database/quills/types";
import { MAX_RAW_EML_BYTES } from "../../../inbound/mime-parser";
import {
  assertAllowedProviderUrl,
  providerFetchBytes,
  providerFetchJson,
} from "../http";
import { type ProviderMessageEnvelope, MailboxProviderError } from "../types";

export const GRAPH_ORIGIN = "https://graph.microsoft.com";

export interface GraphDeltaItem {
  id: string;
  conversationId?: string;
  isRead?: boolean;
  isDraft?: boolean;
  flag?: { flagStatus?: string };
  "@removed"?: { reason?: string };
}

export interface GraphDeltaResponse {
  value?: GraphDeltaItem[];
  "@odata.nextLink"?: string;
  "@odata.deltaLink"?: string;
}

export function buildM365Headers(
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

export async function fetchRawM365Mime(
  accessToken: string,
  basePath: string,
  item: GraphDeltaItem,
  role: MailboxFolderRole,
): Promise<ProviderMessageEnvelope> {
  try {
    const rawBytes = await providerFetchBytes({
      provider: "microsoft365",
      url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(item.id)}/$value`,
      headers: buildM365Headers(accessToken),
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

export async function drainM365Backfill(args: {
  accessToken: string;
  basePath: string;
  folderId: string;
  cutoffIso: string;
  savedLink?: string;
  remaining: number;
}): Promise<{
  messages: ProviderMessageEnvelope[];
  nextLink?: string;
  done: boolean;
}> {
  const top = Math.max(1, Math.min(args.remaining, 25));
  const freshUrl = `${GRAPH_ORIGIN}${args.basePath}/mailFolders/${encodeURIComponent(args.folderId)}/messages?$select=id,conversationId,isRead,isDraft,flag&$filter=${encodeURIComponent(`receivedDateTime lt ${args.cutoffIso}`)}&$orderby=receivedDateTime%20desc&$top=${top}`;
  const url = args.savedLink
    ? assertAllowedProviderUrl("microsoft365", args.savedLink).toString()
    : freshUrl;
  const page = await providerFetchJson<GraphDeltaResponse>({
    provider: "microsoft365",
    url,
    headers: buildM365Headers(args.accessToken),
  });
  const items = (page.value ?? []).filter((item) => !item.isDraft);
  const messages: ProviderMessageEnvelope[] = [];
  for (const item of items.slice(0, args.remaining)) {
    const env = await fetchRawM365Mime(
      args.accessToken,
      args.basePath,
      item,
      "inbox",
    );
    if (!env.skipReason) messages.push(env);
  }
  return {
    messages,
    nextLink: page["@odata.nextLink"],
    done: !page["@odata.nextLink"],
  };
}
