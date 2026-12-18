import { Link } from "@tanstack/react-router";
import { FolderKanban, MessagesSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../ui/upstream";
import {
  type ProductExperience,
  resolveSwitchHref,
  setActiveProduct,
  splitHref,
} from "./product-memory";

export interface ProductSwitcherProps {
  workspaceId: string;
  userId?: string;
  current: ProductExperience;
  projectsCount?: number;
  feedbackCount?: number;
  onNavigate?: () => void;
  className?: string;
}

const segment =
  "relative flex h-9 md:h-7 touch-hitbox min-w-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium outline-none motion-safe:transition-colors motion-safe:duration-100 motion-safe:ease focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar [&>svg]:size-3.5 [&>svg]:shrink-0";

const activeSegment =
  "bg-(image:--sidebar-active) shadow-(--sidebar-active-shadow) text-foreground";

const inactiveSegment =
  "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground";

function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/**
 * Symmetric two-mode switcher anchored at the top of both the Kaneo Projects
 * sidebar and the Quills Feedback sidebar so users can flip between products
 * in one click while preserving their last visited view on each side.
 */
export function ProductSwitcher({
  workspaceId,
  userId,
  current,
  projectsCount,
  feedbackCount,
  onNavigate,
  className,
}: ProductSwitcherProps) {
  const { t } = useTranslation("quills");
  const projectsTarget = splitHref(
    resolveSwitchHref(userId, workspaceId, "projects", current),
  );
  const feedbackTarget = splitHref(
    resolveSwitchHref(userId, workspaceId, "feedback", current),
  );
  const showProjectsBadge =
    current === "feedback" &&
    typeof projectsCount === "number" &&
    projectsCount > 0;
  const showFeedbackBadge =
    current === "projects" &&
    typeof feedbackCount === "number" &&
    feedbackCount > 0;

  return (
    <nav
      aria-label={t("team.experienceSwitcher", {
        defaultValue: "Switch experience",
      })}
      data-slot="product-switcher"
      className={cn(
        "grid w-full grid-cols-2 gap-0.5 rounded-lg border border-border/80 bg-muted/50 p-0.5 [--ring:var(--muted-foreground)]",
        className,
      )}
    >
      <Link
        {...projectsTarget}
        activeOptions={{ exact: true, includeSearch: false }}
        aria-current={current === "projects" ? "page" : undefined}
        aria-keyshortcuts="Alt+1"
        className={cn(
          segment,
          current === "projects" ? activeSegment : inactiveSegment,
        )}
        onClick={() => {
          setActiveProduct(userId, workspaceId, "projects");
          onNavigate?.();
        }}
      >
        <FolderKanban aria-hidden="true" />
        <span className="truncate">
          {t("team.projects", { defaultValue: "Projects" })}
        </span>{" "}
        {showProjectsBadge ? (
          <span className="min-w-4 shrink-0 rounded-full bg-card px-1 text-center text-xs leading-4 font-medium text-foreground ring-1 ring-border tabular-nums">
            {formatBadgeCount(projectsCount)}
          </span>
        ) : null}
      </Link>
      <Link
        {...feedbackTarget}
        activeOptions={{ exact: true, includeSearch: false }}
        aria-current={current === "feedback" ? "page" : undefined}
        aria-keyshortcuts="Alt+2"
        className={cn(
          segment,
          current === "feedback" ? activeSegment : inactiveSegment,
        )}
        onClick={() => {
          setActiveProduct(userId, workspaceId, "feedback");
          onNavigate?.();
        }}
      >
        <MessagesSquare aria-hidden="true" />
        <span className="truncate">
          {t("team.title", { defaultValue: "Feedback" })}
        </span>{" "}
        {showFeedbackBadge ? (
          <span className="min-w-4 shrink-0 rounded-full bg-foreground px-1 text-center text-xs leading-4 font-semibold text-background tabular-nums">
            {formatBadgeCount(feedbackCount)}
          </span>
        ) : null}
      </Link>
    </nav>
  );
}
