import { skipToken, useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetTeamCounts } from "../hooks/team/use-get-team-counts";
import { useListSettings } from "../hooks/team/use-list-settings";
import { cn } from "../ui/upstream";
import { AppBadge } from "./app-badge";
import { useFavorites } from "./favorites";
import { TeamHeaderContext } from "./header-context";
import { useTeamRuntime } from "./runtime";
import { SettingsSidebar } from "./settings-sidebar";
import { shellMode } from "./shell-mode";
import { type ShellSection, shellSection } from "./shell-section";
import { TeamRail, type TeamRailProps } from "./team-rail";
import { TeamShellMobileHeader } from "./team-shell-mobile-header";
import { TeamSidebar } from "./team-sidebar";
import { usePinnedViews } from "./use-pinned-views";
import { useProductRouteMemory } from "./use-product-route-memory";

export type TeamShellProps = Omit<
  TeamRailProps,
  "userId" | "inboxHome" | "counts" | "onNavigate" | "mode" | "section"
> & {
  children: ReactNode;
};

const SECTION_LABEL_KEYS: Record<ShellSection, string> = {
  conversations: "team.sections.conversations",
  requests: "team.sections.requests",
  workspace: "team.sections.workspace",
};

/**
 * The teammate app layout (RFC 0004 revision 2): the section rail, the light sidebar of the
 * section and the white main surface. Below md the rail and the sidebar open as a sheet from a
 * menu button in a top bar. The path picks the sidebar: the app, the settings or none.
 */
export function TeamShell({ children, ...rail }: TeamShellProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const mode = useLocation({ select: (loc) => shellMode(loc.pathname) });
  const section = useLocation({ select: (loc) => shellSection(loc.pathname) });
  const path = useLocation({ select: (loc) => loc.pathname + loc.searchStr });
  useProductRouteMemory({
    userId: team.viewer.id,
    workspaceId: rail.workspaceId,
    experience: "feedback",
    canSwitch: true,
    record: !team.permissionsLoading && team.permissions.read,
  });
  const cachedNotifications = useQuery<{ isRead?: boolean }[]>({
    queryKey: ["notifications", rail.workspaceId],
    queryFn: skipToken,
  });
  const projectsUnread = (cachedNotifications.data ?? []).filter(
    (item) => !item.isRead,
  ).length;
  const [favorites, toggleFavorite] = useFavorites(rail.workspaceId);
  const header =
    mode === "app"
      ? {
          section: t(SECTION_LABEL_KEYS[section]),
          favorite: favorites.some((item) => item.path === path),
          onFavorite: (title: string) => toggleFavorite(path, title),
        }
      : null;
  useShellStyle();
  const input = {
    param: { workspaceId: mode === "app" ? rail.workspaceId : "" },
  };
  const counts = useGetTeamCounts(input, team.viewer);
  const settings = useListSettings(input, team.viewer);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    setMenuOpen(false);
  }, [path]);
  const visibleCounts =
    counts.error || !team.permissions.read || team.permissionsLoading
      ? undefined
      : counts.data;
  const pins = usePinnedViews(
    section === "conversations",
    mode === "app" && settings.data?.modules?.supportInbox !== false,
  );
  const nav = (onNavigate?: () => void) => (
    <>
      <TeamRail
        {...rail}
        userId={team.viewer.id}
        inboxHome={pins.home}
        mode={mode}
        section={section}
        counts={visibleCounts}
        onNavigate={onNavigate}
      />
      <div className="flex w-64 min-w-0">
        {mode === "settings" ? (
          <SettingsSidebar
            workspaceId={rail.workspaceId}
            projectsCount={projectsUnread}
            onNavigate={onNavigate}
          />
        ) : (
          <TeamSidebar
            key={section}
            pins={pins}
            workspaceId={rail.workspaceId}
            section={section}
            counts={visibleCounts}
            projectsCount={projectsUnread}
            modules={settings.error ? undefined : settings.data?.modules}
            favorites={favorites}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </>
  );
  return (
    <div className="flex h-svh min-h-0 w-full flex-col bg-sidebar [--ring:var(--muted-foreground)] dark:[--faint-foreground:var(--muted-foreground)] md:flex-row">
      <AppBadge workspaceId={rail.workspaceId} viewer={team.viewer} quills />
      {mode === "focus" ? null : (
        <>
          <TeamShellMobileHeader
            workspaceId={rail.workspaceId}
            userId={team.viewer.id}
            workspaceName={rail.workspaceName}
            mode={mode}
            projectsCount={projectsUnread}
            menuOpen={menuOpen}
            onMenuOpenChange={setMenuOpen}
            renderNav={nav}
          />
          <div className="hidden shrink-0 md:flex">{nav()}</div>
        </>
      )}
      <main
        className={cn(
          "relative min-h-0 min-w-0 flex-1 overflow-auto bg-background",
          mode !== "focus" &&
            "md:my-2 md:me-2 md:rounded-xl md:border md:border-border md:shadow-sm",
        )}
      >
        <TeamHeaderContext.Provider value={header}>
          {children}
        </TeamHeaderContext.Provider>
      </main>
    </div>
  );
}

function useShellStyle() {
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-quills-shell", "");
    return () => document.documentElement.removeAttribute("data-quills-shell");
  }, []);
}
