import {
  Activity,
  Bot,
  Inbox,
  type LucideIcon,
  Map as MapIcon,
  Share2,
  Users,
} from "lucide-react";
import type { GetTeamCountsResponse } from "../api/team/get-team-counts";
import type { ListSettingsResponse } from "../api/team/list-settings";
import { portalHref } from "../core/portal-href";
import { statusProgress } from "../core/status-progress";
import {
  conversationViews,
  workspaceViews,
  type TeamNavModule,
  type TeamView,
} from "./nav-views";
import { teamHref } from "./team-href";

export type TeamModules = Partial<ListSettingsResponse["modules"]>;

/** A number of the team counts route (`getQuillsTeamCounts`). */
export type TeamCountKey = {
  [
    Key in keyof GetTeamCountsResponse
  ]: GetTeamCountsResponse[Key] extends number ? Key : never;
}[keyof GetTeamCountsResponse];

export interface TeamNavItem {
  id: string;
  /** A translation key, or `label` for a workspace value such as a status name. */
  labelKey?: string;
  label?: string;
  icon?: LucideIcon;
  /** The status icon of a Requests item. */
  status?: { color: string; progress: number };
  /** The address. `search` must match too for the item to be current. */
  to: string;
  search?: Record<string, string>;
  /** Current only on this exact address, such as the overview. */
  exact?: boolean;
  /** Opens in a new tab, such as the public portal. */
  newTab?: boolean;
  count?: number;
  /** Shows the count in the orange filled badge when it is above zero. */
  attention?: boolean;
}

export interface TeamNavSection {
  id: string;
  labelKey: string;
  items: readonly TeamNavItem[];
}

function moduleEnabled(
  modules: TeamModules | undefined,
  gate?: TeamNavModule,
): boolean {
  return !gate || modules?.[gate] !== false;
}

function buildWorkspaceItems(
  workspaceId: string,
  modules: TeamModules | undefined,
  view: (item: TeamView) => TeamNavItem,
): TeamNavItem[] {
  const visible = workspaceViews.filter((item) =>
    moduleEnabled(modules, item.module),
  );
  const overview = visible.find((item) => item.id === "overview");
  const changelog = visible.find((item) => item.id === "changelog");
  const extras = visible
    .filter((item) => item.id !== "overview" && item.id !== "changelog")
    .map(view);
  return [
    ...(overview ? [view(overview)] : []),
    ...(moduleEnabled(modules, "roadmap")
      ? [
          {
            id: "roadmap",
            labelKey: "team.nav.roadmap",
            icon: MapIcon,
            to: teamHref(workspaceId, "/roadmap"),
          },
        ]
      : []),
    ...(changelog ? [view(changelog)] : []),
    ...(moduleEnabled(modules, "statusPage")
      ? [
          {
            id: "status",
            labelKey: "team.nav.status",
            icon: Activity,
            to: portalHref(workspaceId, "status"),
            newTab: true,
          },
        ]
      : []),
    {
      id: "members",
      labelKey: "team.nav.members",
      icon: Users,
      to: teamHref(workspaceId, "/members"),
    },
    {
      id: "share",
      labelKey: "team.nav.share",
      icon: Share2,
      to: teamHref(workspaceId, "/share"),
    },
    ...extras,
  ];
}

function buildRequestItems(
  workspaceId: string,
  counts: Partial<GetTeamCountsResponse> | undefined,
  modules: TeamModules | undefined,
): TeamNavItem[] {
  if (!moduleEnabled(modules, "feedback")) return [];
  const statuses = counts?.postStatuses ?? [];
  const open = statuses.map((status) => ({ ...status, category: "active" }));
  const posts = teamHref(workspaceId, "/posts");
  return [
    ...statuses.map((status, index) => ({
      id: `status-${status.id}`,
      label: status.name,
      status: {
        color: status.color,
        progress: statusProgress(open, status.id),
      },
      to: posts,
      search: { statusId: status.id },
      count: status.count,
      attention: index === 0,
    })),
    {
      id: "all-requests",
      labelKey: "team.nav.allRequests",
      icon: Inbox,
      to: posts,
      search: { status: "all" },
    },
  ];
}

/**
 * The sidebar sections of a workspace. The Requests items come from the open post statuses
 * of the counts, in status order; the first has the orange badge when it has posts.
 * Disabled modules (`false`) are hidden; while modules load (`undefined`), every view shows.
 */
export function teamSections(
  workspaceId: string,
  counts?: Partial<GetTeamCountsResponse>,
  modules?: TeamModules,
): readonly TeamNavSection[] {
  const view = ({
    path,
    countKey,
    module: _module,
    ...item
  }: TeamView): TeamNavItem => ({
    ...item,
    to: teamHref(workspaceId, path),
    count: countKey ? counts?.[countKey] : undefined,
  });
  return [
    {
      id: "conversations",
      labelKey: "team.sections.conversations",
      items: conversationViews
        .filter((item) => moduleEnabled(modules, item.module))
        .flatMap((item) => {
          const link = view(item);
          if (item.id !== "all") return [link];
          return [
            link,
            {
              id: "handled-by-ai",
              icon: Bot,
              to: link.to,
              search: { status: "ai" },
              labelKey: "team-conversations.agent.all",
            },
          ];
        }),
    },
    {
      id: "requests",
      labelKey: "team.sections.requests",
      items: buildRequestItems(workspaceId, counts, modules),
    },
    {
      id: "workspace",
      labelKey: "team.sections.workspace",
      items: buildWorkspaceItems(workspaceId, modules, view),
    },
  ];
}
