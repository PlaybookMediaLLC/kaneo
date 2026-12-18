import type { usePinnedViews } from "./use-pinned-views";
import { PinnedViews } from "./pinned-views";
import { SavedMessages } from "./saved-messages";
import { useState } from "react";
import { SearchField } from "../ui/inbox/search-field";
import { filterSettingsNav } from "./filter-settings-nav";
import { groupedNavigation } from "./grouped-navigation";
import { useViewPreference } from "./use-view-preference";
import { Link, useNavigate } from "@tanstack/react-router";
import { SquarePen, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetTeamCountsResponse } from "../api/team/get-team-counts";
import { IconButton } from "../ui/inbox/icon-button";
import { teamSections, type TeamModules } from "./nav";
import { ProductSwitcher } from "./product-switcher";
import { useTeamRuntime } from "./runtime";
import type { ShellSection } from "./shell-section";
import type { Favorite } from "./favorites";
import { SidebarNav } from "./sidebar-nav";
import { teamHref } from "./team-href";

export interface TeamSidebarProps {
  workspaceId: string;
  /** The rail section whose views the sidebar lists. */
  section: ShellSection;
  pins?: ReturnType<typeof usePinnedViews>;
  counts?: GetTeamCountsResponse;
  projectsCount?: number;
  /** Workspace module flags; disabled (`false`) modules are hidden. */
  modules?: TeamModules;
  /** The starred views, listed above the section's views. */
  favorites?: readonly Favorite[];
  /** Runs after a view is chosen, for example to close the sheet on small screens. */
  onNavigate?: () => void;
}

/**
 * The sidebar beside the rail: the symmetric product switcher, the section name,
 * New request and the views of the section. Settings is on the rail.
 */
export function TeamSidebar({
  workspaceId,
  section,
  pins,
  counts,
  projectsCount,
  modules,
  favorites = [],
  onNavigate,
}: TeamSidebarProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const current = teamSections(workspaceId, counts, modules).find(
    (item) => item.id === section,
  )!;
  const [closed, save] = useViewPreference("sidebar");
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const groups = groupedNavigation(
    workspaceId,
    current,
    modules,
    team.permissions.manageSettings,
  );
  const views = filterSettingsNav(groups, query, t);
  const first = views[0]?.items[0];
  const collapsed = closed?.split(",").filter(Boolean) ?? [];
  const searching = Boolean(query.trim());
  const openFirstMatch = (key: string) => {
    if (key === "Escape") setQuery("");
    if (key !== "Enter" || !first) return;
    if (first.newTab) window.open(first.to, "_blank", "noopener,noreferrer");
    else void navigate({ to: first.to, search: first.search });
    setQuery("");
    onNavigate?.();
  };
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 px-2.5 pt-2 pb-3">
      <div className="flex h-11 shrink-0 items-center">
        <ProductSwitcher
          workspaceId={workspaceId}
          userId={team.viewer.id}
          current="feedback"
          projectsCount={projectsCount}
          onNavigate={onNavigate}
        />
      </div>
      <div className="flex h-8 shrink-0 items-center gap-1 ps-2">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">
          {t(current.labelKey)}
        </p>
        {team.permissions.create && modules?.feedback !== false ? (
          <IconButton
            label={t("team.newRequest")}
            render={
              <Link
                to={teamHref(workspaceId, "/posts")}
                search={{ new: true }}
                onClick={onNavigate}
              />
            }
          >
            <SquarePen aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>
      <SearchField
        shortcut={false}
        label={t("team.desk.searchViews")}
        value={query}
        onChange={setQuery}
        onKeyDown={(event) => openFirstMatch(event.key)}
      />
      {section === "conversations" && !searching && (
        <>
          <PinnedViews pins={pins} onNavigate={onNavigate} />
          <SavedMessages
            key={`${workspaceId}:${team.viewer.id}`}
            onNavigate={onNavigate}
          />
        </>
      )}
      {favorites.length && !searching ? (
        <SidebarNav
          label={t("team.favorites")}
          className="flex-none"
          sections={[
            {
              id: "favorites",
              labelKey: "team.favorites",
              items: favoriteItems(favorites),
            },
          ]}
          onNavigate={onNavigate}
        />
      ) : null}
      <SidebarNav
        label={t("team.navigation")}
        sections={views}
        hideLabels={section !== "workspace"}
        collapsed={searching ? [] : collapsed}
        toggle={
          section === "workspace" && !searching
            ? (id) => save(toggleCollapsed(collapsed, id))
            : undefined
        }
        onNavigate={onNavigate}
      >
        {first ? null : (
          <p className="px-2 text-sm text-muted-foreground">
            {t("settings.noMatch")}
          </p>
        )}
      </SidebarNav>
    </div>
  );
}

function toggleCollapsed(collapsed: readonly string[], id: string): string {
  return (
    collapsed.includes(id)
      ? collapsed.filter((key) => key !== id)
      : [...collapsed, id]
  ).join(",");
}

function favoriteItems(favorites: readonly Favorite[]) {
  return favorites.map((item) => ({
    id: item.path,
    label: item.label,
    icon: Star,
    // A starred address with a search matches only that search.
    to: item.path.split("?")[0]!,
    search: Object.fromEntries(
      new URLSearchParams(item.path.split("?")[1] ?? ""),
    ),
    exact: true,
  }));
}
