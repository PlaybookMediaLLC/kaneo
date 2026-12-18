import { usePinnedViews } from "./use-pinned-views";
import { useLocation } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetTeamCounts } from "../hooks/team/use-get-team-counts";
import { useListSettings } from "../hooks/team/use-list-settings";
import { IconButton } from "../ui/inbox/icon-button";
import {
  cn,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "../ui/upstream";
import { AppBadge } from "./app-badge";
import { useFavorites } from "./favorites";
import { TeamHeaderContext } from "./header-context";
import { useTeamRuntime } from "./runtime";
import { SettingsSidebar } from "./settings-sidebar";
import { shellMode } from "./shell-mode";
import { shellSection } from "./shell-section";
import { TeamRail, type TeamRailProps } from "./team-rail";
import { TeamSidebar } from "./team-sidebar";

export type TeamShellProps = Omit<
  TeamRailProps,
  "inboxHome" | "counts" | "onNavigate" | "mode" | "section"
> & {
  children: ReactNode;
};

/**
 * The teammate app layout (RFC 0004 revision 2): the section rail, the light sidebar of the
 * section and the white main surface. Below md the rail and the sidebar open as a sheet from a
 * menu button in a top bar. The path picks the sidebar: the app, the settings or none (settings
 * spec 1.2).
 */
export function TeamShell({ children, ...rail }: TeamShellProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const mode = useLocation({
    select: (location) => shellMode(location.pathname),
  });
  const section = useLocation({
    select: (location) => shellSection(location.pathname),
  });
  // The starred address keeps the search, so a filtered view stars as itself.
  const path = useLocation({
    select: (location) => location.pathname + location.searchStr,
  });
  const [favorites, toggleFavorite] = useFavorites(rail.workspaceId);
  const sectionLabels = {
    conversations: t("team.sections.conversations"),
    requests: t("team.sections.requests"),
    workspace: t("team.sections.workspace"),
  };
  const header =
    mode === "app"
      ? {
          section: sectionLabels[section],
          favorite: favorites.some((item) => item.path === path),
          onFavorite: (title: string) => toggleFavorite(path, title),
        }
      : null;
  useShellStyle();
  // The counts and module toggles are non-blocking: a refused or failed request falls back safely.
  const input = {
    param: { workspaceId: mode === "app" ? rail.workspaceId : "" },
  };
  const counts = useGetTeamCounts(input, team.viewer);
  const settings = useListSettings(input, team.viewer);
  const [menuOpen, setMenuOpen] = useState(false);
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
            onNavigate={onNavigate}
          />
        ) : (
          <TeamSidebar
            key={section}
            pins={pins}
            workspaceId={rail.workspaceId}
            section={section}
            counts={visibleCounts}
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
          <div className="flex items-center gap-2 border-b border-border px-2 py-1.5 md:hidden">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger render={<IconButton label={t("team.menu")} />}>
                <Menu aria-hidden="true" />
              </SheetTrigger>
              <SheetContent
                side="left"
                showCloseButton={false}
                className="w-auto max-w-[90vw] flex-row bg-sidebar p-0 [--ring:var(--muted-foreground)]"
              >
                <SheetTitle className="sr-only">
                  {t(
                    mode === "settings"
                      ? "settings.navigation"
                      : "team.navigation",
                  )}
                </SheetTitle>
                {menuOpen ? nav(() => setMenuOpen(false)) : null}
              </SheetContent>
            </Sheet>
            <p className="truncate text-sm font-semibold">
              {rail.workspaceName}
            </p>
          </div>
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
  // The 95% scale and the icon stroke in styles/fork/quills-shell.css match this attribute on html.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-quills-shell", "");
    return () => document.documentElement.removeAttribute("data-quills-shell");
  }, []);
}
