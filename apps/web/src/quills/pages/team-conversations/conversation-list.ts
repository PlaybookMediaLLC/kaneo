import type {
  ListConversationsRequest,
  ListConversationsResponse,
} from "../../api/team/list-conversations";
import type { ListConversationViewsResponse } from "../../api/team/list-conversation-views";
import type { ListPrincipalsResponse } from "../../api/team/list-principals";
import { plainText } from "../../core/plain-text";
import { teamHref } from "../../team/team-href";
import { isChannelFilter, type ChannelFilter } from "./channel-options";

// The conversation list model of the inbox and the detail view: which rows a view
// shows, how a row reads and how its address keeps the list.

export const inboxViews = [
  "queue",
  "open",
  "mine",
  "unassigned",
  "all",
] as const;
export type InboxView = (typeof inboxViews)[number];
export const conversationStatuses = ["open", "snoozed", "closed"] as const;
export type ConversationStatus = (typeof conversationStatuses)[number];
/**
 * The status filter of a list: a conversation status, the spam or archived view, "unread" (any
 * status with customer messages the team has not read), or "any" for every status.
 */
export const listStatuses = [
  ...conversationStatuses,
  "ai",
  "ai-pending",
  "ai-escalated",
  "ai-resolved",
  "spam",
  "archived",
  "unread",
  "any",
] as const;
export type ListStatus = (typeof listStatuses)[number];
export const priorities = ["urgent", "high", "medium", "low", "none"] as const;
export type Priority = (typeof priorities)[number];

export type Conversation = ListConversationsResponse["items"][number];
export type SavedView = ListConversationViewsResponse["items"][number];
export type Teammate = ListPrincipalsResponse["items"][number];
type Query = ListConversationsRequest["query"];

export const viewTitleKeys: Record<InboxView, string> = {
  queue: "team-conversations.views.queue",
  open: "team-conversations.views.open",
  mine: "team-conversations.views.mine",
  unassigned: "team-conversations.views.unassigned",
  all: "team-conversations.views.all",
};
export const priorityKeys: Record<Priority, string> = {
  urgent: "team-conversations.priority.urgent",
  high: "team-conversations.priority.high",
  medium: "team-conversations.priority.medium",
  low: "team-conversations.priority.low",
  none: "team-conversations.priority.none",
};

/** The list that the detail view came from, kept in its address. */
export interface ListContext {
  view: InboxView;
  status: ListStatus;
  /** A saved conversation view; its rules replace the status filter. */
  savedView?: string;
  /** The search text. */
  search?: string;
  productId?: string;
  /** Optional channel filter (messenger, email, voice, whatsapp, etc.). */
  channel?: ChannelFilter;
}

/** Saved rules replace the status tab but keep the current assignee scope. */
export function withSavedView(
  context: ListContext,
  savedView: string,
): ListContext {
  return {
    ...context,
    status: context.view === "all" ? "any" : context.status,
    savedView,
  };
}

const pick = <T extends string>(values: readonly T[], value: unknown, or: T) =>
  values.includes(value as T) ? (value as T) : or;
// The router reads "?q=42" as a number, so a number is search text too.
const text = (value: unknown, max: number) =>
  (typeof value === "string" || typeof value === "number") && String(value)
    ? String(value).slice(0, max)
    : undefined;

/**
 * The list context from route values. An unknown value falls back to the default: the "all"
 * view shows every status, the other views the open conversations.
 */
export function readContext(
  values: Record<string, unknown>,
  view?: unknown,
): ListContext {
  const inbox = pick(inboxViews, view ?? values.view, "all");
  const channel = isChannelFilter(values.channel) ? values.channel : undefined;
  const context: ListContext = {
    view: inbox,
    status: pick(listStatuses, values.status, inbox === "all" ? "any" : "open"),
    search: text(values.q, 200),
    ...(text(values.productId, 80)
      ? { productId: text(values.productId, 80) }
      : {}),
    ...(channel ? { channel } : {}),
  };
  const savedView = text(values.savedView, 200);
  return savedView ? withSavedView(context, savedView) : context;
}

// ponytail: a saved view's attribute, kind and ticket rules have no list filter; add them
// when listQuillsConversations accepts them.
const ruleParams: Record<string, (value: string) => Partial<Query>> = {
  status: (value) => ({ status: value as ConversationStatus }),
  priority: (value) => ({ priority: value as Priority }),
  assignee: (value) => ({ assignee: value === "me" ? "mine" : value }),
  product: (value) => ({ productId: value }),
  team: (value) => ({ teamId: value }),
  tag: (value) => ({ tagId: value }),
  source: (value) => ({ source: value }),
  waiting: () => ({ waitingOnly: "true" }),
  unread: () => ({ unreadOnly: "true" }),
  archived: () => ({ view: "archived" }),
};

const STATUS_QUERY: Partial<Record<ListStatus, Partial<Query>>> = {
  ai: { assistant: "all" },
  "ai-pending": { assistant: "pending" },
  "ai-escalated": { assistant: "escalated" },
  "ai-resolved": { assistant: "resolved" },
  spam: { view: "spam" },
  archived: { view: "archived" },
  unread: { unreadOnly: "true" },
};

/**
 * The list query of a view. The queue is the open conversations that wait for a team reply,
 * longest wait first. Elsewhere the status filter applies, unless a saved view's rules and
 * sort apply instead, inside the view's assignee scope. Spam has its own API view.
 */
export function listQuery(context: ListContext, saved?: SavedView): Query {
  const base = {
    limit: "50",
    ...(context.productId ? { productId: context.productId } : {}),
    ...(context.search ? { search: context.search } : {}),
    ...(context.channel ? { channel: context.channel } : {}),
  };
  if (context.view === "queue" && !saved) {
    return { ...base, sort: "waiting", status: "open", waitingOnly: "true" };
  }
  const assignee =
    context.view === "mine" || context.view === "unassigned"
      ? { assignee: context.view }
      : {};
  const query: Query = { ...base, sort: saved?.sort ?? "recent", ...assignee };
  if (saved) {
    return Object.assign(
      query,
      ...saved.filters.rules.map(
        (rule) => ruleParams[rule.field]?.(String(rule.value ?? "")) ?? {},
      ),
    );
  }
  if (context.status === "any") return query;
  return {
    ...query,
    ...(STATUS_QUERY[context.status] ?? {
      status: context.status as ConversationStatus,
    }),
  };
}

/** Row selection and bulk actions must identify a conversation by the same name. */
export function conversationLabel(item: Conversation, unknown: string) {
  return item.subject || item.visitorName || item.visitorEmail || unknown;
}

/** The data of one ConversationRow: the subject, then the last message as plain text. */
export function rowData(
  item: Conversation,
  people: ReadonlyMap<string, Teammate>,
  labels: { unknown: string; resolved: string; spam: string },
) {
  const assignee = item.assignedAgentPrincipalId
    ? people.get(item.assignedAgentPrincipalId)
    : undefined;
  const spam = item.endReason === "spam";
  const preview = plainText(item.lastMessagePreview);
  const subject = preview === item.subject ? null : item.subject;
  return {
    person: {
      name: item.visitorName ?? item.visitorEmail ?? labels.unknown,
      avatarUrl: item.visitorAvatarUrl,
    },
    title: item.productName
      ? [item.productName, subject].filter(Boolean).join(" · ")
      : subject,
    preview,
    time: item.lastMessageAt,
    assignee: item.assignedAgentPrincipalId
      ? {
          name: assignee?.name ?? labels.unknown,
          avatarUrl: assignee?.avatarUrl,
        }
      : null,
    badge:
      item.status !== "closed"
        ? null
        : spam
          ? { id: "spam", label: labels.spam, tone: "error" as const }
          : {
              id: "resolved",
              label: labels.resolved,
              tone: "success" as const,
            },
    unread: item.unreadCount > 0,
  };
}

/** Teammates by principal ID. */
export const peopleById = (items: readonly Teammate[] = []) =>
  new Map(items.map((person) => [person.id, person]));

const search = (
  context: ListContext,
  withView: boolean,
  extra: Record<string, string>,
) =>
  new URLSearchParams({
    ...(withView ? { view: context.view } : {}),
    status: context.status,
    ...(context.savedView ? { savedView: context.savedView } : {}),
    ...(context.productId ? { productId: context.productId } : {}),
    ...(context.search ? { q: context.search } : {}),
    ...(context.channel ? { channel: context.channel } : {}),
    ...extra,
  }).toString();

/** The address of a list view. `extra` adds `new` (new message) or `next` (open the first row). */
export const listHref = (
  workspaceId: string,
  context: ListContext,
  extra: Record<string, string> = {},
) =>
  `${teamHref(workspaceId, `/conversations/${context.view}`)}?${search(context, false, extra)}`;

/** The address of a conversation, with the list that it came from. */
export const conversationHref = (
  workspaceId: string,
  conversationId: string,
  context: ListContext,
) =>
  `${teamHref(workspaceId, `/conversations/${encodeURIComponent(conversationId)}`)}?${search(context, true, {})}`;
