import {
  AlarmClock,
  Archive,
  Bot,
  UserRoundCheck,
  Sparkles,
  CircleCheck,
  Inbox,
  type LucideIcon,
  Mail,
  MessagesSquare,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import type { CreateConversationViewRequest } from "../../api/team/create-conversation-view";
import {
  viewTitleKeys,
  withSavedView,
  type InboxView,
  type ListContext,
  type ListStatus,
  conversationStatuses,
  type SavedView,
} from "./conversation-list";

export interface ListFilter {
  id: string;
  labelKey: string;
  icon: LucideIcon;
  view: InboxView;
  status: ListStatus;
  /** Starts a new group in the menu, after a divider. */
  group?: boolean;
}

/** The filter menu of design section 2. */
export const listFilters: readonly ListFilter[] = [
  {
    id: "open",
    labelKey: "team-conversations.views.open",
    icon: Inbox,
    view: "open",
    status: "open",
  },
  {
    id: "mine",
    labelKey: "team-conversations.views.mine",
    icon: UserRound,
    view: "mine",
    status: "open",
  },
  {
    id: "all",
    labelKey: "team-conversations.views.all",
    icon: MessagesSquare,
    view: "all",
    status: "any",
  },
  {
    id: "unread",
    labelKey: "team-conversations.filters.unread",
    icon: Mail,
    view: "all",
    status: "unread",
  },
  {
    id: "snoozed",
    labelKey: "team-conversations.filters.snoozed",
    icon: AlarmClock,
    view: "all",
    status: "snoozed",
  },
  {
    id: "resolved",
    labelKey: "team-conversations.filters.resolved",
    icon: CircleCheck,
    view: "all",
    status: "closed",
  },
  {
    id: "ai",
    labelKey: "team-conversations.agent.all",
    view: "all",
    status: "ai",
    icon: Bot,
    group: true,
  },
  {
    id: "ai-pending",
    labelKey: "team-conversations.agent.pending",
    view: "all",
    status: "ai-pending",
    icon: Sparkles,
  },
  {
    id: "ai-escalated",
    labelKey: "team-conversations.agent.escalated",
    view: "all",
    status: "ai-escalated",
    icon: UserRoundCheck,
  },
  {
    id: "ai-resolved",
    labelKey: "team-conversations.agent.resolved",
    view: "all",
    status: "ai-resolved",
    icon: CircleCheck,
  },
  {
    id: "spam",
    labelKey: "team-conversations.filters.spam",
    icon: ShieldAlert,
    view: "all",
    status: "spam",
    group: true,
  },
  {
    id: "archived",
    labelKey: "team-conversations.filters.archived",
    icon: Archive,
    view: "all",
    status: "archived",
  },
];

const SAVED = "view:";
/** The menu value of a saved view. */
export const savedValue = (id: string) => `${SAVED}${id}`;

/** The menu value of a list: a saved view, a filter, or "" for a list outside the menu. */
export const filterValue = (context: ListContext) =>
  context.savedView
    ? savedValue(context.savedView)
    : (listFilters.find(
        (filter) =>
          filter.view === context.view && filter.status === context.status,
      )?.id ?? "");

/** The list that a menu value chooses. A saved view keeps the current scope and search. */
export function chooseFilter(
  context: ListContext,
  value: string,
): ListContext | null {
  if (value.startsWith(SAVED))
    return withSavedView(context, value.slice(SAVED.length));
  const filter = listFilters.find((item) => item.id === value);
  return filter
    ? {
        view: filter.view,
        status: filter.status,
        search: context.search,
        ...(context.productId ? { productId: context.productId } : {}),
        ...(context.channel ? { channel: context.channel } : {}),
      }
    : null;
}

/** The pane title: the saved view's name, the filter's label or the view's title. */
export function listTitle(
  context: ListContext,
  views: readonly SavedView[],
  t: (key: string) => string,
) {
  const saved = views.find((view) => view.id === context.savedView);
  if (saved) return saved.name;
  const value = filterValue(context);
  const filter = listFilters.find((item) => item.id === value);
  return t(filter?.labelKey ?? viewTitleKeys[context.view]);
}

type Rules = CreateConversationViewRequest["json"]["filters"]["rules"];

/**
 * The rules that save the current list as a view. Spam, the search text and a saved view have no
 * rule, so those lists cannot be saved (null).
 */
export function viewRules(context: ListContext): Rules | null {
  if (
    context.status === "spam" ||
    context.status.startsWith("ai") ||
    context.savedView ||
    context.search
  )
    return null;
  const rules: Rules = [];
  if (context.productId)
    rules.push({ field: "product", value: context.productId });
  if (context.view === "queue")
    return [
      ...rules,
      { field: "status", value: "open" },
      { field: "waiting", value: true },
    ];
  if (context.view === "mine") rules.push({ field: "assignee", value: "me" });
  if (context.view === "unassigned")
    rules.push({ field: "assignee", value: "unassigned" });
  if (context.status === "unread" || context.status === "archived")
    rules.push({ field: context.status, value: true });
  else {
    const status = conversationStatuses.find(
      (value) => value === context.status,
    );
    if (status) rules.push({ field: "status", value: status });
  }
  return rules;
}
