import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { Button, cn } from "../../../ui/upstream";
import type { Entry } from "../week";

export interface DayItemsProps {
  items: Entry[];
  today: boolean;
  show: boolean;
  onToggle: () => void;
}
export function DayItems({ items, today, show, onToggle }: DayItemsProps) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const labels = {
    waitingDay: t("team.desk.waitingDay"),
    requestDay: t("team.desk.requestDay"),
    shippedDay: t("team.desk.shippedDay"),
    scheduledDay: t("team.desk.scheduledDay"),
  };
  return (
    <div className="flex flex-col gap-1">
      {items.slice(0, show ? items.length : 2).map((item) => {
        const waiting = item.label === "waitingDay";
        return (
          <Link
            key={item.path}
            to={teamHref(workspaceId, item.path)}
            title={item.title}
            className={cn(
              "flex flex-col gap-0.5 rounded-md px-2 py-1.5 text-xs outline-none hover:inset-ring hover:inset-ring-foreground/10 focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors motion-safe:duration-100",
              waiting
                ? "bg-destructive/8 hover:bg-destructive/12"
                : today
                  ? "border bg-background shadow-xs hover:bg-accent"
                  : "bg-muted/70 hover:bg-muted",
            )}
          >
            <span
              className={cn(
                "truncate font-medium",
                waiting
                  ? "text-destructive-foreground"
                  : "text-muted-foreground",
              )}
            >
              {labels[item.label]}
            </span>
            <span dir="auto" className="truncate">
              {item.title}
            </span>
          </Link>
        );
      })}
      {items.length > 2 && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-expanded={show}
          onClick={onToggle}
          className="justify-start px-2 text-muted-foreground hover:text-foreground"
        >
          {show
            ? t("team.desk.fewer")
            : t("team.desk.dayMore", { count: items.length - 2 })}
        </Button>
      )}
    </div>
  );
}
