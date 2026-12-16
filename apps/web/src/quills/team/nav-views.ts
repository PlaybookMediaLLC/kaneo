import {
  Activity,
  BookOpen,
  Bot,
  ChartColumn,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Lightbulb,
  Inbox,
  LayoutGrid,
  ListChecks,
  Megaphone,
  MessagesSquare,
  Rocket,
  Settings,
  Sparkles,
  Ticket,
  UserRound,
  Zap,
} from "lucide-react";
import type { ListSettingsResponse } from "../api/team/list-settings";
import type { TeamCountKey, TeamNavItem } from "./nav";

export type TeamNavModule = keyof ListSettingsResponse["modules"];

/** A sidebar view of the teammate app, before the workspace and the counts fill it in. */
export type TeamView = Omit<TeamNavItem, "to" | "count"> & {
  /** The path after /feedback/{id}. The overview is "". */
  path: string;
  countKey?: TeamCountKey;
  /** Optional workspace module toggle that hides this view when set to false. */
  module?: TeamNavModule;
};

// The views of design section 1. Lanes add their views here.
export const conversationViews: readonly TeamView[] = [
  {
    id: "queue",
    path: "/conversations/queue",
    labelKey: "team-conversations.views.queue",
    icon: Zap,
    countKey: "queueConversations",
    attention: true,
    module: "supportInbox",
  },
  {
    id: "open",
    path: "/conversations/open",
    labelKey: "team-conversations.views.open",
    icon: Inbox,
    countKey: "openConversations",
    module: "supportInbox",
  },
  {
    id: "all",
    path: "/conversations/all",
    exact: true,
    labelKey: "team-conversations.views.all",
    icon: MessagesSquare,
    module: "supportInbox",
  },
  {
    id: "tickets",
    path: "/tickets",
    labelKey: "team-tickets.title",
    icon: Ticket,
    countKey: "openTickets",
    module: "supportTickets",
  },
  {
    id: "my-tickets",
    path: "/my-tickets",
    labelKey: "team-tickets.mine",
    icon: UserRound,
    module: "supportTickets",
  },
  {
    id: "pending-actions",
    path: "/pending-actions",
    labelKey: "settings.nav.pendingActions",
    icon: CheckCircle2,
    module: "ai",
  },
  {
    id: "qa-monitors",
    path: "/qa-monitors",
    labelKey: "settings.nav.qaMonitors",
    icon: ClipboardCheck,
    module: "ai",
  },
  {
    id: "operator",
    path: "/operator",
    labelKey: "settings.nav.operator",
    icon: Bot,
    module: "ai",
  },
];
export const workspaceViews: readonly TeamView[] = [
  {
    id: "overview",
    path: "",
    labelKey: "team.nav.home",
    icon: LayoutGrid,
    exact: true,
  },
  {
    id: "help-center",
    path: "/help-center",
    labelKey: "settings.nav.helpCenter",
    icon: BookOpen,
    module: "helpCenter",
  },
  {
    id: "status-page",
    path: "/status-page",
    labelKey: "settings.nav.statusPage",
    icon: Activity,
    module: "statusPage",
  },
  {
    id: "changelog",
    path: "/changelog",
    labelKey: "team-changelog.nav",
    icon: Megaphone,
    module: "changelog",
  },
  {
    id: "releases",
    path: "/releases",
    labelKey: "team-releases.nav",
    icon: Rocket,
    countKey: "draftReleases",
    module: "changelog",
  },
  {
    id: "triage",
    path: "/triage",
    labelKey: "team-triage.nav",
    icon: ListChecks,
  },
  {
    id: "duplicates",
    path: "/duplicates",
    labelKey: "duplicates.nav",
    icon: Copy,
    countKey: "pendingDuplicates",
  },
  {
    id: "knowledge",
    path: "/knowledge",
    labelKey: "knowledge.nav",
    icon: Lightbulb,
    module: "helpCenter",
  },
  {
    id: "autopilot",
    path: "/autopilot",
    labelKey: "autopilot.nav",
    icon: Sparkles,
    countKey: "pendingSignals",
    module: "ai",
  },
  {
    id: "insights",
    path: "/insights",
    labelKey: "insights.nav",
    icon: ChartColumn,
  },
  {
    id: "surveys",
    path: "/surveys",
    labelKey: "surveys.title",
    icon: ClipboardList,
    module: "surveys",
  },
  {
    id: "settings",
    path: "/settings",
    labelKey: "team.nav.settings",
    icon: Settings,
  },
];
