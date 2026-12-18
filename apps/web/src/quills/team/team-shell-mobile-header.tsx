import { Link } from "@tanstack/react-router";
import { FolderKanban, Menu } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../ui/inbox/icon-button";
import {
  Button,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "../ui/upstream";
import {
  resolveSwitchHref,
  setActiveProduct,
  splitHref,
} from "./product-memory";
import type { ShellMode } from "./shell-mode";

export interface TeamShellMobileHeaderProps {
  workspaceId: string;
  userId?: string;
  workspaceName?: string;
  mode: ShellMode;
  projectsCount?: number;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  renderNav: (onNavigate: () => void) => ReactNode;
}

/**
 * Compact mobile header shown below `md` in the teammate app: drawer trigger,
 * workspace title, and a one-tap button back to Kaneo Projects.
 */
export function TeamShellMobileHeader({
  workspaceId,
  userId,
  workspaceName,
  mode,
  projectsCount,
  menuOpen,
  onMenuOpenChange,
  renderNav,
}: TeamShellMobileHeaderProps) {
  const { t } = useTranslation("quills");
  const projectsTarget = splitHref(
    resolveSwitchHref(userId, workspaceId, "projects", "feedback"),
  );
  const showCount = typeof projectsCount === "number" && projectsCount > 0;
  return (
    <header className="flex items-center gap-2 border-b border-border px-2 py-1.5 md:hidden">
      <Sheet open={menuOpen} onOpenChange={onMenuOpenChange}>
        <SheetTrigger render={<IconButton label={t("team.menu")} />}>
          <Menu aria-hidden="true" />
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-auto max-w-[90vw] flex-row bg-sidebar p-0 [--ring:var(--muted-foreground)]"
        >
          <SheetTitle className="sr-only">
            {t(mode === "settings" ? "settings.navigation" : "team.navigation")}
          </SheetTitle>
          {menuOpen ? renderNav(() => onMenuOpenChange(false)) : null}
        </SheetContent>
      </Sheet>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">
        {workspaceName}
      </p>
      <Button
        variant="outline"
        size="sm"
        render={
          <Link
            {...projectsTarget}
            onClick={() => setActiveProduct(userId, workspaceId, "projects")}
          />
        }
      >
        <FolderKanban aria-hidden="true" />
        <span>{t("team.projects", { defaultValue: "Projects" })}</span>{" "}
        {showCount ? (
          <span className="min-w-4 shrink-0 rounded-full bg-muted px-1 text-center text-xs leading-4 font-medium text-muted-foreground tabular-nums">
            {projectsCount > 99 ? "99+" : projectsCount}
          </span>
        ) : null}
      </Button>
    </header>
  );
}
