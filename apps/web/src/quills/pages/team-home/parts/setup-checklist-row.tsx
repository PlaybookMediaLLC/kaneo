import { Link } from "@tanstack/react-router";
import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn, Kbd } from "../../../ui/upstream";

export interface SetupChecklistRowProps {
  label: string;
  done: boolean;
  /** Admin deep-link target. Omitted for read-only viewer rows and action buttons. */
  to?: string;
  search?: Record<string, string>;
  hash?: string;
  /** Click handler for interactive button rows such as the ⌘K command-menu step. */
  onAction?: () => void;
  /** Optional keyboard shortcut badge string displayed at the trailing edge. */
  shortcut?: string;
  /** Optional custom trailing element (e.g. platform-aware ShortcutKeys). */
  trailing?: ReactNode;
}

const rowClass =
  "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors";
const interactiveClass =
  "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** One compact row inside `SetupChecklist`: link for managers, action button for ⌘K, or plain text for viewers. */
export function SetupChecklistRow({
  label,
  done,
  to,
  search,
  hash,
  onAction,
  shortcut,
  trailing,
}: SetupChecklistRowProps) {
  const { t } = useTranslation("quills");
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full border",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background",
        )}
      >
        {done ? <Check className="size-2.5" /> : null}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          done && "text-muted-foreground line-through",
        )}
      >
        {label}
        <span className="sr-only">
          {`, ${done ? t("team.setup.stepDone") : t("team.setup.stepPending")}`}
        </span>
      </span>
      {trailing ?? (shortcut ? <Kbd>{shortcut}</Kbd> : null)}
      {to ? (
        <ChevronRight
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      ) : null}
    </>
  );

  if (onAction) {
    return (
      <li>
        <button
          type="button"
          onClick={onAction}
          className={cn(rowClass, interactiveClass, "w-full text-start")}
        >
          {content}
        </button>
      </li>
    );
  }
  if (to) {
    return (
      <li>
        <Link
          to={to}
          search={search}
          hash={hash}
          className={cn(rowClass, interactiveClass)}
        >
          {content}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <div className={rowClass}>{content}</div>
    </li>
  );
}
