import { Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { useViewPreference } from "../../../team/use-view-preference";
import { teamHref } from "../../../team/team-href";
import { Button, SectionHeader, cn } from "../../../ui/upstream";
import { useWorkItems, type SummaryProps } from "../use-work-items";

export type WorkSummaryProps = SummaryProps;

export function WorkSummary(props: WorkSummaryProps) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const [more, showMore] = useViewPreference("overview.actions");
  const expanded = more === "all";
  const items = useWorkItems(props).filter(
    (item) => item.show && item.value !== undefined && item.value > 0,
  );
  const primary = items.filter((item) => item.hint);
  const extra = primary.length ? items.length - primary.length : 0;
  if (!items.length && (!props.data || !props.counts || !props.setup))
    return null;
  return (
    <section
      aria-label={t("team.desk.metrics")}
      className="desk-metrics min-w-0"
    >
      <SectionHeader
        title={t("team.desk.attention")}
        action={
          extra > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-muted-foreground hover:text-foreground"
              aria-expanded={expanded}
              onClick={() => showMore(expanded ? null : "all")}
            >
              {expanded
                ? t("team.desk.fewer")
                : t("team.desk.more", { count: extra })}
            </Button>
          )
        }
      />
      {!items.length && (
        <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <CheckCircle2 aria-hidden className="size-4" />
          {t("team.desk.clear")}
        </p>
      )}
      {(expanded || !extra ? items : primary).map((item) => {
        const { label, path, icon: Icon, value, hint, action } = item;
        const urgent = path === "/conversations/queue";
        const iconTone = urgent
          ? "text-destructive-foreground"
          : "text-muted-foreground";
        const content = (
          <>
            <Icon aria-hidden className={cn("size-4 shrink-0", iconTone)} />
            <strong className="w-6 shrink-0 text-center text-xs font-medium text-muted-foreground tabular-nums">
              {value}
            </strong>
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {hint && (
              <span className="hidden max-w-[27%] truncate text-xs text-muted-foreground @lg/stack:block">
                {hint}
              </span>
            )}
            <span
              className={cn(
                "shrink-0 text-xs font-medium underline-offset-4 group-hover:underline group-focus-visible:underline",
                urgent && "text-destructive-foreground",
              )}
            >
              {action}
            </span>
          </>
        );
        const description = [label, item.task ?? value, hint, action]
          .filter(Boolean)
          .join(", ");
        const className =
          "desk-metric group flex min-h-11 w-full items-center gap-2 border-b border-border/60 px-1 text-start text-sm last:border-0 hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors motion-safe:duration-100 @md/stack:gap-3";
        const rowProps = { className, "aria-label": description };
        return path ? (
          <Link
            {...rowProps}
            key={label}
            to={teamHref(workspaceId, path)}
            search={item.search}
            hash={item.hash}
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            {...rowProps}
            key={label}
            onClick={props.onAnnounce}
          >
            {content}
          </button>
        );
      })}
    </section>
  );
}
